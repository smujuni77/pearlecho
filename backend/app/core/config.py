"""Application configuration loaded from environment variables."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    app_name: str = "PearlEcho"
    app_env: str = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"
    cors_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:3000", "http://127.0.0.1:3000"]
    )

    # Security
    docs_enabled: bool = True
    allowed_hosts: list[str] = Field(default_factory=lambda: ["*"])
    max_request_bytes: int = 2 * 1024 * 1024
    max_upload_bytes: int = 50 * 1024 * 1024
    rate_limit_enabled: bool = True
    rate_limit_backend: str = "database"  # "database" (shared) | "memory"
    login_max_failures: int = 5
    login_lockout_seconds: int = 900
    register_rate_limit_per_minute: int = 60
    upload_rate_limit_per_minute: int = 120
    security_hsts: bool = False

    # Sessions & cookies. Session and creator-key cookies are HttpOnly; the CSRF
    # cookie is intentionally readable by the frontend for double-submit.
    session_cookie_name: str = "pearlecho_session"
    csrf_cookie_name: str = "pearlecho_csrf"
    cookie_secure: bool | None = None  # None => secure only in production
    cookie_samesite: str = "lax"
    session_cookie_max_age: int = 30 * 24 * 60 * 60
    creator_key_cookie_max_age: int = 30 * 24 * 60 * 60

    # Creator-key escrow encryption at rest. Set ESCROW_ENCRYPTION_KEY (or
    # SECRET_KEY) in production; the key is derived with SHA-256 into a Fernet key.
    secret_key: str = "change-me-in-production"
    escrow_encryption_key: str | None = None

    @property
    def is_production(self) -> bool:
        return self.app_env.strip().lower() in {"production", "prod"}

    @property
    def cookie_secure_flag(self) -> bool:
        return self.cookie_secure if self.cookie_secure is not None else self.is_production

    @property
    def cookie_samesite_value(self) -> str:
        value = (self.cookie_samesite or "lax").strip().lower()
        return value if value in {"lax", "strict", "none"} else "lax"

    # Database
    database_url: str = "postgresql+psycopg://pearlecho:pearlecho@localhost:5432/pearlecho"

    # Storage
    storage_backend: str = "local"  # "local" | "s3"
    storage_local_root: str = "./data"
    storage_endpoint: str | None = None
    storage_access_key: str | None = None
    storage_secret_key: str | None = None
    storage_bucket: str = "pearlecho"
    storage_region: str = "us-east-1"
    storage_public_base_url: str | None = None

    # Email
    # mail_backend: "console" (dev — prints/logs instead of sending) | "smtp"
    mail_backend: str = "console"
    mail_from: str = "PearlEcho <no-reply@pearlecho.org>"
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_use_tls: bool = True


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()