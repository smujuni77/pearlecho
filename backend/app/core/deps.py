"""FastAPI dependencies for authentication and authorization.

Sessions are accepted from an ``Authorization: Bearer`` header (API clients)
or from the HttpOnly session cookie (browser). Cookie-authenticated state
changing requests must also present the ``X-CSRF-Token`` header matching the
``pearlecho_csrf`` double-submit cookie.
"""

import hmac

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models import ADMIN, REVIEWER, User
from app.services import auth_service

_bearer = HTTPBearer(auto_error=False)
_UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def _request_token(
    request: Request, creds: HTTPAuthorizationCredentials | None
) -> tuple[str | None, bool]:
    """Return (token, via_cookie). An explicit bearer header takes precedence."""
    if creds is not None and creds.credentials:
        return creds.credentials, False
    cookie_token = request.cookies.get(settings.session_cookie_name)
    if cookie_token:
        return cookie_token, True
    return None, False


def _check_csrf(request: Request) -> None:
    cookie = request.cookies.get(settings.csrf_cookie_name)
    header = request.headers.get("x-csrf-token")
    if not cookie or not header or not hmac.compare_digest(cookie, header):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF validation failed. Refresh the page and try again.",
        )


def _authenticate(
    request: Request,
    creds: HTTPAuthorizationCredentials | None,
    db: Session,
) -> tuple[User | None, str | None, bool]:
    token, via_cookie = _request_token(request, creds)
    if not token:
        return None, None, via_cookie
    user = auth_service.get_user_from_token(db, token)
    if user is not None and via_cookie and request.method.upper() in _UNSAFE_METHODS:
        _check_csrf(request)
    return user, token, via_cookie


def get_optional_user(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User | None:
    user, _, _ = _authenticate(request, creds, db)
    return user


def get_current_user(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User:
    user, _, _ = _authenticate(request, creds, db)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="You must be signed in to do that.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def get_current_session(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> tuple[User, str]:
    """Like :func:`get_current_user`, but also returns the raw session token."""
    user, token, _ = _authenticate(request, creds, db)
    if user is None or token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="You must be signed in to do that.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user, token


def require_reviewer(user: User = Depends(get_current_user)) -> User:
    if user.role not in {REVIEWER, ADMIN}:
        raise HTTPException(
            status_code=403,
            detail="Only accepted reviewers can access the review queue.",
        )
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != ADMIN:
        raise HTTPException(status_code=403, detail="Admin access required.")
    return user