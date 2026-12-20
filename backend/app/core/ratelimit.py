"""Rate limiting for brute-force, lockout and abuse protection.

By default counters are stored in the database so limits are shared by every
API worker; a small in-process sliding-window limiter remains available as a
fallback (``RATE_LIMIT_BACKEND=memory``) and is used automatically if the
database is temporarily unavailable.
"""

from __future__ import annotations

import logging
import threading
import time
from collections import deque
from datetime import datetime, timedelta, timezone

from sqlalchemy import case, delete
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.rate_limit import RateLimitCounter

logger = logging.getLogger("pearlecho.ratelimit")


def _now() -> datetime:
    return datetime.now(timezone.utc)


class SlidingWindowLimiter:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._events: dict[str, deque[float]] = {}
        self._last_prune = time.monotonic()

    def _prune_locked(self, key: str, window_seconds: float) -> deque[float]:
        queue = self._events.get(key)
        if queue is None:
            queue = deque()
            self._events[key] = queue
        cutoff = time.monotonic() - window_seconds
        while queue and queue[0] <= cutoff:
            queue.popleft()
        return queue

    def _maybe_prune_locked(self, now: float) -> None:
        if now - self._last_prune < 60:
            return
        self._last_prune = now
        stale = [key for key, queue in self._events.items() if not queue or queue[-1] < now - 3600]
        for key in stale:
            del self._events[key]

    def allow(self, key: str, limit: int, window_seconds: float) -> bool:
        """Record one attempt if the key is under its limit."""
        if limit <= 0:
            return True
        now = time.monotonic()
        with self._lock:
            self._maybe_prune_locked(now)
            queue = self._prune_locked(key, window_seconds)
            if len(queue) >= limit:
                return False
            queue.append(now)
            return True

    def count(self, key: str, window_seconds: float) -> int:
        with self._lock:
            return len(self._prune_locked(key, window_seconds))

    def record(self, key: str, window_seconds: float) -> int:
        now = time.monotonic()
        with self._lock:
            queue = self._prune_locked(key, window_seconds)
            queue.append(now)
            return len(queue)

    def clear(self, key: str) -> None:
        with self._lock:
            self._events.pop(key, None)

    def reset(self) -> None:
        with self._lock:
            self._events.clear()


class DatabaseRateLimiter:
    """Fixed-window counters stored in ``rate_limit_counters``.

    The increment is a single atomic ``INSERT ... ON CONFLICT DO UPDATE`` on
    PostgreSQL (and SQLite), so concurrent workers cannot lose increments.
    """

    def _increment(self, db: Session, key: str, window_seconds: float) -> int:
        now = _now()
        expires_at = now + timedelta(seconds=window_seconds)
        table = RateLimitCounter
        dialect = db.get_bind().dialect.name
        if dialect == "postgresql":
            from sqlalchemy.dialects.postgresql import insert as dialect_insert
        elif dialect == "sqlite":
            from sqlalchemy.dialects.sqlite import insert as dialect_insert
        else:
            return self._increment_generic(db, key, now, expires_at)

        stmt = dialect_insert(table).values(key=key, count=1, expires_at=expires_at)
        stmt = stmt.on_conflict_do_update(
            index_elements=[table.key],
            set_={
                "count": case((table.expires_at <= now, 1), else_=table.count + 1),
                "expires_at": case((table.expires_at <= now, expires_at), else_=table.expires_at),
                "updated_at": now,
            },
        ).returning(table.count)
        count = int(db.execute(stmt).scalar_one())
        db.commit()
        return count

    def _increment_generic(self, db: Session, key: str, now: datetime, expires_at: datetime) -> int:
        row = db.get(RateLimitCounter, key)
        if row is None:
            row = RateLimitCounter(key=key, count=1, expires_at=expires_at)
            db.add(row)
        elif row.expires_at <= now:
            row.count = 1
            row.expires_at = expires_at
        else:
            row.count += 1
        db.commit()
        return int(row.count)

    def allow(self, db: Session, key: str, limit: int, window_seconds: float) -> bool:
        if limit <= 0:
            return True
        return self._increment(db, key, window_seconds) <= limit

    def count(self, db: Session, key: str, window_seconds: float) -> int:
        row = db.get(RateLimitCounter, key)
        if row is None or row.expires_at <= _now():
            return 0
        return int(row.count)

    def record(self, db: Session, key: str, window_seconds: float) -> int:
        return self._increment(db, key, window_seconds)

    def clear(self, db: Session, key: str) -> None:
        row = db.get(RateLimitCounter, key)
        if row is not None:
            db.delete(row)
            db.commit()

    def reset(self, db: Session) -> None:
        db.execute(delete(RateLimitCounter))
        db.commit()


class RateLimiter:
    """Facade choosing the shared database backend or the in-process fallback."""

    def __init__(self) -> None:
        self._memory = SlidingWindowLimiter()
        self._database = DatabaseRateLimiter()

    @staticmethod
    def _use_database() -> bool:
        return (settings.rate_limit_backend or "database").strip().lower() != "memory"

    def allow(self, db: Session | None, key: str, limit: int, window_seconds: float) -> bool:
        if limit <= 0:
            return True
        if self._use_database() and db is not None:
            try:
                return self._database.allow(db, key, limit, window_seconds)
            except SQLAlchemyError:
                db.rollback()
                logger.warning("Database rate limiter unavailable; using in-process fallback.", exc_info=True)
        return self._memory.allow(key, limit, window_seconds)

    def count(self, db: Session | None, key: str, window_seconds: float) -> int:
        if self._use_database() and db is not None:
            try:
                return self._database.count(db, key, window_seconds)
            except SQLAlchemyError:
                db.rollback()
                logger.warning("Database rate limiter unavailable; using in-process fallback.", exc_info=True)
        return self._memory.count(key, window_seconds)

    def record(self, db: Session | None, key: str, window_seconds: float) -> int:
        if self._use_database() and db is not None:
            try:
                return self._database.record(db, key, window_seconds)
            except SQLAlchemyError:
                db.rollback()
                logger.warning("Database rate limiter unavailable; using in-process fallback.", exc_info=True)
        return self._memory.record(key, window_seconds)

    def clear(self, db: Session | None, key: str) -> None:
        if self._use_database() and db is not None:
            try:
                self._database.clear(db, key)
            except SQLAlchemyError:
                db.rollback()
                logger.warning("Database rate limiter unavailable; using in-process fallback.", exc_info=True)
        self._memory.clear(key)

    def reset(self) -> None:
        self._memory.reset()
        if not self._use_database():
            return
        try:
            from app.core.database import SessionLocal

            with SessionLocal() as db:
                self._database.reset(db)
        except SQLAlchemyError:
            logger.warning("Could not reset database rate limits.", exc_info=True)


limiter = RateLimiter()


def reset_rate_limits() -> None:
    limiter.reset()
