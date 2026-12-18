"""ASGI security middleware: response headers and request-body size limits."""

from __future__ import annotations

import json

from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.config import settings

_SECURITY_HEADERS = {
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "no-referrer",
    "permissions-policy": "camera=(), geolocation=(), microphone=()",
    "cross-origin-opener-policy": "same-origin",
    "content-security-policy": "frame-ancestors 'none'",
    "x-permitted-cross-domain-policies": "none",
}


class SecurityHeadersMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_wrapper(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                for key, value in _SECURITY_HEADERS.items():
                    headers.setdefault(key, value)
                if settings.security_hsts:
                    headers.setdefault(
                        "strict-transport-security",
                        "max-age=63072000; includeSubDomains",
                    )
                headers["server"] = settings.app_name
            await send(message)

        await self.app(scope, receive, send_wrapper)


def _is_upload(scope: Scope) -> bool:
    return scope.get("method") == "POST" and str(scope.get("path", "")).endswith("/media")


async def _send_too_large(send: Send, limit: int) -> None:
    payload = json.dumps(
        {"detail": f"Request body too large. The limit is {limit} bytes."}
    ).encode("utf-8")
    await send(
        {
            "type": "http.response.start",
            "status": 413,
            "headers": [
                (b"content-type", b"application/json"),
                (b"content-length", str(len(payload)).encode("ascii")),
                (b"connection", b"close"),
            ],
        }
    )
    await send({"type": "http.response.body", "body": payload})


class BodySizeLimitMiddleware:
    """Reject oversized request bodies before they reach route handlers.

    Non-upload requests are buffered up to ``max_request_bytes`` so chunked
    transfer encoding cannot bypass the limit. Uploads are capped by their
    Content-Length here and are additionally read incrementally (with the same
    cap) by the upload endpoint.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        upload = _is_upload(scope)
        # Multipart framing adds a small overhead on top of the file itself.
        limit = settings.max_upload_bytes + 64 * 1024 if upload else settings.max_request_bytes

        raw_headers = dict(scope.get("headers") or [])
        content_length = raw_headers.get(b"content-length")
        if content_length is not None:
            try:
                declared = int(content_length)
            except ValueError:
                declared = -1
            if declared > limit:
                await _send_too_large(send, limit)
                return

        if upload:
            await self.app(scope, receive, send)
            return

        body = bytearray()
        more_body = True
        while more_body:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            body.extend(chunk)
            if len(body) > limit:
                await _send_too_large(send, limit)
                return
            more_body = message.get("more_body", False)

        replayed = False

        async def replay_receive() -> Message:
            nonlocal replayed
            if not replayed:
                replayed = True
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return {"type": "http.request", "body": b"", "more_body": False}

        await self.app(scope, replay_receive, send)
