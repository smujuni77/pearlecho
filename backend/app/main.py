"""PearlEcho API — FastAPI application entry point.

Exposes the Cultural Object archive, its provenance, permissions and search.
"""

import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.core.config import settings
from app.core.middleware import BodySizeLimitMiddleware, SecurityHeadersMiddleware
from app.routers import (
    admin,
    auth,
    collections,
    creator_keys,
    cultural_object_resources,
    cultural_objects,
    reference,
    search,
)

logger = logging.getLogger("pearlecho.api")

_docs_enabled = settings.docs_enabled and not settings.is_production

app = FastAPI(
    title=f"{settings.app_name} API",
    description=(
        "The Living Memory of Africa. "
        "An AI-powered living archive for African oral culture. "
        "Original recordings are preserved immutably; everything else is a "
        "rights-aware, provenance-linked derivative."
    ),
    version="0.1.0",
    debug=settings.debug,
    docs_url="/docs" if _docs_enabled else None,
    redoc_url=None,
    openapi_url="/openapi.json" if _docs_enabled else None,
)

if settings.allowed_hosts and settings.allowed_hosts != ["*"]:
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.allowed_hosts)

app.add_middleware(BodySizeLimitMiddleware)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Creator-Key", "X-CSRF-Token", "Range"],
    expose_headers=["Accept-Ranges", "Content-Range", "Content-Length"],
    max_age=600,
)


@app.exception_handler(IntegrityError)
async def integrity_error_handler(request: Request, exc: IntegrityError):
    return JSONResponse(status_code=409, content={"detail": "Conflict: resource already exists."})


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error."})

api = settings.api_v1_prefix

app.include_router(auth.router, prefix=api)
app.include_router(admin.router, prefix=api)
app.include_router(creator_keys.router, prefix=api)
app.include_router(reference.languages_router, prefix=api)
app.include_router(reference.communities_router, prefix=api)
app.include_router(reference.places_router, prefix=api)
app.include_router(reference.contributors_router, prefix=api)
app.include_router(cultural_objects.router, prefix=api)
app.include_router(cultural_object_resources.router, prefix=api)
app.include_router(collections.router, prefix=api)
app.include_router(search.router, prefix=api)


@app.get("/", tags=["meta"])
def root():
    return {
        "name": settings.app_name,
        "mission": "No generation should be the last generation to remember a story.",
        "docs": "/docs",
        "version": "0.1.0",
    }


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok"}