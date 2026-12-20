"""Load / stress test for the PearlEcho API.

Exercises concurrent public reads, authenticated reads, object creation and
media streaming against a running server, then reports throughput, latency
percentiles and any unexpected responses.

Usage:
    python scripts/stress_test.py --base-url http://127.0.0.1:8000/api/v1 \
        --concurrency 40 --requests 800 --write-ratio 0.1
"""

from __future__ import annotations

import argparse
import asyncio
import itertools
import random
import sys
import time
import uuid
from urllib.parse import urlparse

import httpx


def _percentile(sorted_values: list[float], pct: float) -> float:
    if not sorted_values:
        return 0.0
    index = min(len(sorted_values) - 1, int(round((pct / 100) * (len(sorted_values) - 1))))
    return sorted_values[index]


async def _setup(client: httpx.AsyncClient) -> dict:
    parsed_base = urlparse(str(client.base_url))
    health_url = f"{parsed_base.scheme}://{parsed_base.netloc}/health"
    health = await client.get(health_url)
    if health.status_code != 200:
        raise RuntimeError(f"Health check failed at {health_url}: {health.status_code} {health.text}")

    langs = (await client.get("/languages")).json()
    communities = (await client.get("/communities")).json()
    places = (await client.get("/places")).json()
    luganda = next(l for l in langs if l.get("iso_639_3") == "lug")

    email = f"stress-{uuid.uuid4().hex[:12]}@example.com"
    registered = await client.post(
        "/auth/register",
        json={
            "email": email,
            "password": "StressTest!2026",
            "display_name": "Stress Runner",
            "language_ids": [luganda["id"]],
            "place_ids": [places[0]["id"]],
            "community_ids": [communities[0]["id"]],
        },
    )
    if registered.status_code != 201:
        raise RuntimeError(f"Registration failed: {registered.status_code} {registered.text}")
    token = registered.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    created = await client.post(
        "/cultural-objects",
        json={
            "object_type": "story",
            "title": "Stress baseline object",
            "original_language_id": luganda["id"],
            "place_id": places[0]["id"],
            "community_id": communities[0]["id"],
        },
        headers=headers,
    )
    if created.status_code != 201:
        raise RuntimeError(f"Baseline object failed: {created.status_code} {created.text}")
    obj = created.json()

    upload = await client.post(
        f"/cultural-objects/{obj['id']}/media",
        files={"file": ("stress.wav", b"stress-audio-" * 1024, "audio/wav")},
        headers=headers,
    )
    if upload.status_code != 201:
        raise RuntimeError(f"Baseline upload failed: {upload.status_code} {upload.text}")
    asset = upload.json()

    return {
        "token": token,
        "headers": headers,
        "health_url": health_url,
        "object_id": obj["id"],
        "object_code": obj["object_code"],
        "asset_id": asset["id"],
        "luganda": luganda["id"],
        "place": places[0]["id"],
        "community": communities[0]["id"],
    }


def _build_plan(total: int, write_ratio: float) -> list[str]:
    write_weight = max(0.0, min(1.0, write_ratio))
    read_types = [
        ("health", 5),
        ("languages", 5),
        ("list_objects", 20),
        ("search", 15),
        ("filter_objects", 10),
        ("get_object", 15),
        ("me", 10),
        ("media", 10),
    ]
    read_total = sum(weight for _, weight in read_types)
    choices: list[str] = []
    weights: list[float] = []
    for name, weight in read_types:
        choices.append(name)
        weights.append((1.0 - write_weight) * weight / read_total)
    if write_weight > 0:
        choices.append("create_object")
        weights.append(write_weight)

    rng = random.Random(1337)
    return rng.choices(choices, weights=weights, k=total)


async def _run_request(
    client: httpx.AsyncClient, plan_item: str, ctx: dict, created_codes: list[str]
) -> tuple[str, int, float]:
    start = time.perf_counter()
    headers = ctx["headers"]
    if plan_item == "health":
        resp = await client.get(ctx["health_url"])
    elif plan_item == "languages":
        resp = await client.get("/languages")
    elif plan_item == "list_objects":
        resp = await client.get("/cultural-objects", params={"limit": 20})
    elif plan_item == "search":
        resp = await client.get("/search", params={"q": "hare"})
    elif plan_item == "filter_objects":
        resp = await client.get("/cultural-objects", params={"object_type": "story"})
    elif plan_item == "get_object":
        resp = await client.get(f"/cultural-objects/{ctx['object_id']}", headers=headers)
    elif plan_item == "me":
        resp = await client.get("/auth/me", headers=headers)
    elif plan_item == "media":
        resp = await client.get(
            f"/cultural-objects/{ctx['object_id']}/media/{ctx['asset_id']}",
            headers=headers,
        )
    elif plan_item == "create_object":
        resp = await client.post(
            "/cultural-objects",
            json={
                "object_type": "story",
                "title": f"Stress object {uuid.uuid4().hex[:10]}",
                "original_language_id": ctx["luganda"],
                "place_id": ctx["place"],
                "community_id": ctx["community"],
            },
            headers=headers,
        )
        if resp.status_code == 201:
            created_codes.append(resp.json()["object_code"])
    else:  # pragma: no cover - plan is fixed
        raise AssertionError(plan_item)
    elapsed = time.perf_counter() - start
    return plan_item, resp.status_code, elapsed


async def run(args: argparse.Namespace) -> int:
    limits = httpx.Limits(
        max_connections=args.concurrency, max_keepalive_connections=args.concurrency
    )
    timeout = httpx.Timeout(args.timeout)
    async with httpx.AsyncClient(
        base_url=args.base_url.rstrip("/"), limits=limits, timeout=timeout
    ) as client:
        ctx = await _setup(client)
        plan = _build_plan(args.requests, args.write_ratio)

        counter = itertools.count()
        latencies: list[float] = []
        status_counts: dict[int, int] = {}
        by_kind: dict[str, dict] = {}
        unexpected: list[str] = []
        errors: list[str] = []
        created_codes: list[str] = []
        lock = asyncio.Lock()

        expected = {"health": 200, "languages": 200, "list_objects": 200, "search": 200,
                    "filter_objects": 200, "get_object": 200, "me": 200, "media": 200,
                    "create_object": 201}

        async def worker() -> None:
            while True:
                index = next(counter)
                if index >= len(plan):
                    return
                kind = plan[index]
                try:
                    _, status, elapsed = await _run_request(client, kind, ctx, created_codes)
                except Exception as exc:  # network/timeout errors
                    async with lock:
                        errors.append(f"{kind}: {type(exc).__name__}: {exc}")
                    continue
                async with lock:
                    latencies.append(elapsed)
                    status_counts[status] = status_counts.get(status, 0) + 1
                    bucket = by_kind.setdefault(kind, {"count": 0, "errors": 0, "max": 0.0})
                    bucket["count"] += 1
                    bucket["max"] = max(bucket["max"], elapsed)
                    if status != expected[kind]:
                        bucket["errors"] += 1
                        if len(unexpected) < 20:
                            unexpected.append(f"{kind} -> {status}")

        started = time.perf_counter()
        await asyncio.gather(*(worker() for _ in range(args.concurrency)))
        duration = time.perf_counter() - started

    latencies.sort()
    total = len(latencies) + len(errors)
    success_count = sum(count for code, count in status_counts.items() if code < 400)
    duplicates = len(created_codes) - len(set(created_codes))
    print("=" * 64)
    print(f"Stress test against {args.base_url}")
    print(
        f"requests={total} concurrency={args.concurrency} "
        f"write_ratio={args.write_ratio} duration={duration:.2f}s"
    )
    print(f"throughput={total / duration:.1f} req/s")
    if latencies:
        print(
            "latency ms: "
            f"min={latencies[0] * 1000:.1f} "
            f"mean={sum(latencies) / len(latencies) * 1000:.1f} "
            f"p50={_percentile(latencies, 50) * 1000:.1f} "
            f"p95={_percentile(latencies, 95) * 1000:.1f} "
            f"p99={_percentile(latencies, 99) * 1000:.1f} "
            f"max={latencies[-1] * 1000:.1f}"
        )
    print(f"status counts: {dict(sorted(status_counts.items()))}")
    print(f"transport errors: {len(errors)}")
    print(f"unexpected responses: {len(unexpected)}")
    print(f"objects created: {len(created_codes)} (duplicate codes: {duplicates})")
    for kind, stats in sorted(by_kind.items()):
        print(
            f"  {kind:15s} count={stats['count']:4d} unexpected={stats['errors']:3d} "
            f"max_ms={stats['max'] * 1000:.1f}"
        )
    if unexpected:
        print("unexpected samples:", "; ".join(unexpected[:10]))
    if errors:
        print("transport error samples:", "; ".join(errors[:5]))

    print(f"successful responses: {success_count}/{total}")
    return 1 if (errors or unexpected or duplicates) else 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Stress test the PearlEcho API")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000/api/v1")
    parser.add_argument("--concurrency", type=int, default=40)
    parser.add_argument("--requests", type=int, default=800)
    parser.add_argument("--write-ratio", type=float, default=0.1)
    parser.add_argument("--timeout", type=float, default=30.0)
    args = parser.parse_args()
    return asyncio.run(run(args))


if __name__ == "__main__":
    sys.exit(main())
