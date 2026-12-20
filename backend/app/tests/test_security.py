"""Security regression tests for the hardened API."""

import uuid

import pytest


def _register(client, reference_ids, password="password123"):
    email = f"sec-{uuid.uuid4().hex[:12]}@example.com"
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": password,
            "language_ids": [reference_ids["luganda"]],
            "place_ids": [reference_ids["place"]],
            "community_ids": [reference_ids["community"]],
        },
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    # The shared TestClient jar now holds cookies from this registration; tests
    # that use bearer headers treat "anonymous" as having no cookies.
    client.cookies.clear()
    return {
        "token": data["access_token"],
        "headers": {"Authorization": f"Bearer {data['access_token']}"},
        "user": data["user"],
        "email": email,
        "password": password,
    }


def _create_object(client, reference_ids, headers, **overrides):
    payload = {
        "object_type": "story",
        "title": f"Security test {uuid.uuid4().hex[:8]}",
        "original_language_id": reference_ids["luganda"],
        "community_id": reference_ids["community"],
        "place_id": reference_ids["place"],
    }
    payload.update(overrides)
    resp = client.post("/api/v1/cultural-objects", json=payload, headers=headers)
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_security_headers_present(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.headers["x-content-type-options"] == "nosniff"
    assert resp.headers["x-frame-options"] == "DENY"
    assert resp.headers["referrer-policy"] == "no-referrer"
    assert resp.headers["content-security-policy"] == "frame-ancestors 'none'"
    assert resp.headers["x-permitted-cross-domain-policies"] == "none"


def test_reference_mutations_require_admin(client, member):
    anon = client.post("/api/v1/languages", json={"name": "AnonLang"})
    assert anon.status_code == 401
    forbidden = client.post(
        "/api/v1/languages", json={"name": "MemberLang"}, headers=member["headers"]
    )
    assert forbidden.status_code == 403


def test_collections_require_auth_and_visibility(client, reference_ids):
    anon = client.post("/api/v1/collections", json={"name": "Anon collection"})
    assert anon.status_code == 401

    alice = _register(client, reference_ids)
    bob = _register(client, reference_ids)
    alice_obj = _create_object(client, reference_ids, alice["headers"])

    bob_collection = client.post(
        "/api/v1/collections", json={"name": "Bob's picks"}, headers=bob["headers"]
    )
    assert bob_collection.status_code == 201, bob_collection.text
    bob_cid = bob_collection.json()["id"]

    anon_add = client.post(
        f"/api/v1/collections/{bob_cid}/items",
        json={"cultural_object_id": alice_obj["id"]},
    )
    assert anon_add.status_code == 401

    # Bob cannot add Alice's private draft to a collection.
    hidden = client.post(
        f"/api/v1/collections/{bob_cid}/items",
        json={"cultural_object_id": alice_obj["id"]},
        headers=bob["headers"],
    )
    assert hidden.status_code == 404

    alice_collection = client.post(
        "/api/v1/collections", json={"name": "Alice's picks"}, headers=alice["headers"]
    ).json()
    own = client.post(
        f"/api/v1/collections/{alice_collection['id']}/items",
        json={"cultural_object_id": alice_obj["id"]},
        headers=alice["headers"],
    )
    assert own.status_code == 201


def test_login_lockout_after_repeated_failures(client, reference_ids):
    acct = _register(client, reference_ids)
    for _ in range(5):
        bad = client.post(
            "/api/v1/auth/login", json={"email": acct["email"], "password": "wrong-password"}
        )
        assert bad.status_code == 401
        assert bad.json()["detail"] == "Incorrect email or password."

    locked = client.post(
        "/api/v1/auth/login", json={"email": acct["email"], "password": "wrong-password"}
    )
    assert locked.status_code == 429
    assert "retry-after" in locked.headers

    # Even the correct password is refused while the lockout window is active.
    still_locked = client.post(
        "/api/v1/auth/login", json={"email": acct["email"], "password": acct["password"]}
    )
    assert still_locked.status_code == 429


def test_oversized_json_body_rejected(client, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "max_request_bytes", 512)
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "bigbody@example.com", "password": "x" * 2048},
    )
    assert resp.status_code == 413


def test_upload_size_limit_and_filename_sanitization(client, reference_ids, monkeypatch):
    from app.core.config import settings

    acct = _register(client, reference_ids)
    obj = _create_object(client, reference_ids, acct["headers"])

    monkeypatch.setattr(settings, "max_upload_bytes", 1024)
    too_big = client.post(
        f"/api/v1/cultural-objects/{obj['id']}/media",
        files={"file": ("big.wav", b"A" * 4096, "audio/wav")},
        headers=acct["headers"],
    )
    assert too_big.status_code == 413

    uploaded = client.post(
        f"/api/v1/cultural-objects/{obj['id']}/media",
        files={"file": ("../../evil<script>.wav", b"tiny-audio", "audio/wav")},
        headers=acct["headers"],
    )
    assert uploaded.status_code == 201, uploaded.text
    body = uploaded.json()
    assert ".." not in body["storage_key"]
    assert "<" not in body["storage_key"] and ">" not in body["storage_key"]
    assert body["storage_key"].startswith("originals/")
    assert "<" not in body["original_filename"] and ">" not in body["original_filename"]


def test_svg_upload_is_not_served_inline(client, reference_ids):
    acct = _register(client, reference_ids)
    obj = _create_object(client, reference_ids, acct["headers"])
    uploaded = client.post(
        f"/api/v1/cultural-objects/{obj['id']}/media",
        files={"file": ("x.svg", b"<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>", "image/svg+xml")},
        headers=acct["headers"],
    )
    assert uploaded.status_code == 201, uploaded.text
    stream = client.get(
        f"/api/v1/cultural-objects/{obj['id']}/media/{uploaded.json()['id']}",
        headers=acct["headers"],
    )
    assert stream.status_code == 200
    assert stream.headers["content-type"].startswith("application/octet-stream")
    assert stream.headers.get("content-disposition") == "attachment"


def test_search_wildcards_are_literal(client, reference_ids):
    from sqlalchemy import update as sa_update

    from app.core.database import SessionLocal
    from app.models import CulturalObject

    acct = _register(client, reference_ids)
    percent = _create_object(
        client, reference_ids, acct["headers"], title="Percent 100% literal tale"
    )
    unrelated = _create_object(
        client, reference_ids, acct["headers"], title="Unrelated zebra tale"
    )
    with SessionLocal() as db:
        db.execute(
            sa_update(CulturalObject)
            .where(CulturalObject.id.in_([percent["id"], unrelated["id"]]))
            .values(status="published")
        )
        db.commit()

    resp = client.get("/api/v1/search", params={"q": "%"})
    assert resp.status_code == 200
    ids = {r["id"] for r in resp.json()["results"]}
    assert percent["id"] in ids
    assert unrelated["id"] not in ids

    listing = client.get("/api/v1/cultural-objects", params={"q": "%"})
    assert listing.status_code == 200
    listing_ids = {o["id"] for o in listing.json()["items"]}
    assert percent["id"] in listing_ids
    assert unrelated["id"] not in listing_ids


def test_relationship_cannot_target_another_users_draft(client, reference_ids):
    alice = _register(client, reference_ids)
    bob = _register(client, reference_ids)
    alice_obj = _create_object(client, reference_ids, alice["headers"])
    bob_obj = _create_object(client, reference_ids, bob["headers"])

    blocked = client.post(
        f"/api/v1/cultural-objects/{bob_obj['id']}/relationships",
        json={"target_object_id": alice_obj["id"], "relationship_type": "variant_of"},
        headers=bob["headers"],
    )
    assert blocked.status_code == 403

    own = client.post(
        f"/api/v1/cultural-objects/{alice_obj['id']}/relationships",
        json={"target_object_id": alice_obj["id"], "relationship_type": "variant_of"},
        headers=alice["headers"],
    )
    assert own.status_code == 201, own.text


def test_transcription_cannot_reference_foreign_media_or_transcript(client, reference_ids):
    alice = _register(client, reference_ids)
    bob = _register(client, reference_ids)
    alice_obj = _create_object(client, reference_ids, alice["headers"])
    bob_obj = _create_object(client, reference_ids, bob["headers"])

    upload = client.post(
        f"/api/v1/cultural-objects/{alice_obj['id']}/media",
        files={"file": ("a.wav", b"audio-bytes", "audio/wav")},
        headers=alice["headers"],
    ).json()
    transcript = client.post(
        f"/api/v1/cultural-objects/{alice_obj['id']}/transcriptions",
        json={"text": "Alice's transcript."},
        headers=alice["headers"],
    ).json()

    bad_media = client.post(
        f"/api/v1/cultural-objects/{bob_obj['id']}/transcriptions",
        json={"text": "Stolen media.", "media_asset_id": upload["id"]},
        headers=bob["headers"],
    )
    assert bad_media.status_code == 422

    bad_translation = client.post(
        f"/api/v1/cultural-objects/{bob_obj['id']}/translations",
        json={"text": "Stolen transcript.", "source_transcription_id": transcript["id"]},
        headers=bob["headers"],
    )
    assert bad_translation.status_code == 404


def test_provenance_event_type_is_validated(client, reference_ids):
    acct = _register(client, reference_ids)
    obj = _create_object(client, reference_ids, acct["headers"])
    bad = client.post(
        f"/api/v1/cultural-objects/{obj['id']}/provenance",
        json={"event_type": "not_a_real_event", "description": "forged"},
        headers=acct["headers"],
    )
    assert bad.status_code == 422
    good = client.post(
        f"/api/v1/cultural-objects/{obj['id']}/provenance",
        json={"event_type": "status_changed", "description": "legitimate"},
        headers=acct["headers"],
    )
    assert good.status_code == 201


def test_invalid_visibility_rejected(client, reference_ids):
    acct = _register(client, reference_ids)
    resp = client.post(
        "/api/v1/cultural-objects",
        json={"object_type": "story", "title": "Bad visibility", "visibility": "superadmin"},
        headers=acct["headers"],
    )
    assert resp.status_code == 422
    obj = _create_object(client, reference_ids, acct["headers"])
    patched = client.patch(
        f"/api/v1/cultural-objects/{obj['id']}",
        json={"visibility": "public; DROP TABLE"},
        headers=acct["headers"],
    )
    assert patched.status_code == 422


def test_local_storage_blocks_traversal_and_sanitizes_keys(tmp_path):
    from app.core.storage import LocalStorage, StorageError, build_object_key, sanitize_filename

    store = LocalStorage(str(tmp_path))
    store.put("originals/obj/file.bin", b"ok")
    assert store.get("originals/obj/file.bin") == b"ok"
    for bad_key in ["../escape.txt", "a/../../escape.txt", "/etc/passwd", "..\\escape.txt", "C:evil"]:
        with pytest.raises(StorageError):
            store.put(bad_key, b"nope")
    assert not (tmp_path.parent / "escape.txt").exists()

    key = build_object_key(
        "MZ-UG-LGD-STORY-00000001", "originals", "../../evil name<script>.wav"
    )
    assert key.startswith("originals/MZ-UG-LGD-STORY-00000001/")
    assert ".." not in key and "<" not in key and " " not in key
    assert sanitize_filename("..\\..\\x.wav") == "x.wav"


def test_escrow_encryption_roundtrip_and_tamper_detection():
    from app.core.crypto import EscrowCryptoError, decrypt_creator_key, encrypt_creator_key

    plaintext = "a-very-secret-creator-key"
    token = encrypt_creator_key(plaintext)
    assert token != plaintext
    assert plaintext not in token
    assert decrypt_creator_key(token) == plaintext
    with pytest.raises(EscrowCryptoError):
        decrypt_creator_key(token + "x")


def test_production_requires_non_default_escrow_secret(monkeypatch):
    from app.core.config import settings
    from app.core.crypto import EscrowCryptoError, encrypt_creator_key

    monkeypatch.setattr(settings, "app_env", "production")
    monkeypatch.setattr(settings, "escrow_encryption_key", None)
    monkeypatch.setattr(settings, "secret_key", "change-me-in-production")
    with pytest.raises(EscrowCryptoError):
        encrypt_creator_key("x")

    monkeypatch.setattr(settings, "escrow_encryption_key", "a-real-production-secret")
    token = encrypt_creator_key("x")
    assert token != "x"


def test_session_cookies_are_http_only_and_csrf_protects_unsafe_requests(client, reference_ids):
    email = f"cookie-{uuid.uuid4().hex[:10]}@example.com"
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "password123",
            "language_ids": [reference_ids["luganda"]],
            "place_ids": [reference_ids["place"]],
            "community_ids": [reference_ids["community"]],
        },
    )
    assert reg.status_code == 201, reg.text
    set_cookies = reg.headers.get_list("set-cookie")
    session_cookie = next(c for c in set_cookies if c.startswith("pearlecho_session="))
    csrf_cookie = next(c for c in set_cookies if c.startswith("pearlecho_csrf="))
    assert "httponly" in session_cookie.lower()
    assert "httponly" not in csrf_cookie.lower()
    assert "samesite=lax" in session_cookie.lower()
    assert "path=/" in session_cookie.lower()
    assert "secure" not in session_cookie.lower()  # development default
    assert reg.json()["csrf_token"]

    # The HttpOnly session cookie authenticates reads without any JS-held token.
    assert client.get("/api/v1/auth/me").status_code == 200

    payload = {
        "object_type": "story",
        "title": "CSRF test",
        "original_language_id": reference_ids["luganda"],
        "community_id": reference_ids["community"],
        "place_id": reference_ids["place"],
    }
    blocked = client.post("/api/v1/cultural-objects", json=payload)
    assert blocked.status_code == 403
    assert "CSRF" in blocked.json()["detail"]

    csrf = client.cookies.get("pearlecho_csrf")
    assert csrf
    ok = client.post(
        "/api/v1/cultural-objects", json=payload, headers={"X-CSRF-Token": csrf}
    )
    assert ok.status_code == 201, ok.text

    no_csrf_logout = client.post("/api/v1/auth/logout")
    assert no_csrf_logout.status_code == 403
    logout = client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf})
    assert logout.status_code == 200, logout.text
    assert not client.cookies.get("pearlecho_session")
    assert client.get("/api/v1/auth/me").status_code == 401


def test_cookies_are_secure_in_production(monkeypatch):
    from fastapi import Response

    from app.core.config import settings
    from app.core.cookies import set_session_cookies

    monkeypatch.setattr(settings, "app_env", "production")
    resp = Response()
    set_session_cookies(resp, "session-token")
    headers = resp.headers.getlist("set-cookie")
    assert len(headers) == 2
    assert all("Secure" in h for h in headers)
    assert any(h.startswith("pearlecho_session=") and "HttpOnly" in h for h in headers)


def test_rate_limit_counters_are_shared_via_database(monkeypatch):
    from app.core.config import settings
    from app.core.database import SessionLocal
    from app.core.ratelimit import limiter

    monkeypatch.setattr(settings, "rate_limit_backend", "database")
    key = f"test-shared-{uuid.uuid4().hex}"
    with SessionLocal() as db1, SessionLocal() as db2:
        assert limiter.allow(db1, key, 2, 60) is True
        assert limiter.allow(db2, key, 2, 60) is True
        # A counter written through one session is visible/enforced via another.
        assert limiter.allow(db1, key, 2, 60) is False
        limiter.clear(db1, key)
        assert limiter.allow(db2, key, 2, 60) is True
        limiter.clear(db2, key)
