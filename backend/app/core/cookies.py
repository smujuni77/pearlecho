"""Cookie helpers for session auth, CSRF double-submit and creator keys."""

from __future__ import annotations

import secrets
import uuid

from fastapi import Response

from app.core.config import settings


def new_csrf_token() -> str:
    return secrets.token_urlsafe(32)


def creator_key_cookie_name(object_id: uuid.UUID | str) -> str:
    return f"pearlecho_ck_{object_id}"


def creator_key_cookie_path(object_id: uuid.UUID | str) -> str:
    return f"{settings.api_v1_prefix}/cultural-objects/{object_id}"


def _cookie_common() -> dict:
    return {
        "secure": settings.cookie_secure_flag,
        "samesite": settings.cookie_samesite_value,
        "path": "/",
    }


def set_csrf_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=token,
        max_age=settings.session_cookie_max_age,
        httponly=False,
        **_cookie_common(),
    )


def set_session_cookies(response: Response, session_token: str) -> str:
    """Set the HttpOnly session cookie and a fresh CSRF double-submit cookie."""
    csrf_token = new_csrf_token()
    response.set_cookie(
        key=settings.session_cookie_name,
        value=session_token,
        max_age=settings.session_cookie_max_age,
        httponly=True,
        **_cookie_common(),
    )
    set_csrf_cookie(response, csrf_token)
    return csrf_token


def clear_session_cookies(response: Response) -> None:
    response.delete_cookie(
        settings.session_cookie_name,
        httponly=True,
        secure=settings.cookie_secure_flag,
        samesite=settings.cookie_samesite_value,
        path="/",
    )
    response.delete_cookie(
        settings.csrf_cookie_name,
        httponly=False,
        secure=settings.cookie_secure_flag,
        samesite=settings.cookie_samesite_value,
        path="/",
    )


def set_creator_key_cookie(response: Response, object_id: uuid.UUID | str, key: str) -> None:
    """Bind the plaintext creator key to this browser for one object only."""
    response.set_cookie(
        key=creator_key_cookie_name(object_id),
        value=key,
        max_age=settings.creator_key_cookie_max_age,
        httponly=True,
        secure=settings.cookie_secure_flag,
        samesite=settings.cookie_samesite_value,
        path=creator_key_cookie_path(object_id),
    )


def clear_creator_key_cookie(response: Response, object_id: uuid.UUID | str) -> None:
    response.delete_cookie(
        creator_key_cookie_name(object_id),
        httponly=True,
        secure=settings.cookie_secure_flag,
        samesite=settings.cookie_samesite_value,
        path=creator_key_cookie_path(object_id),
    )
