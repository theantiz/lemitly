import asyncio
from collections.abc import AsyncGenerator
import logging
from pathlib import Path
import socket
import ssl
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy import MetaData, text
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    AsyncEngine,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.core.config import get_settings

logger = logging.getLogger("lemitly.database")


NAMING_CONVENTION: dict[str, str] = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=NAMING_CONVENTION)


settings = get_settings()

# ── Lazy engine singleton ─────────────────────────────────────────────────────
# The engine is NOT created at import time. Call get_engine() / get_session_factory()
# to obtain the singleton, which is initialised on first access (i.e. inside the
# lifespan handler). This prevents the app from dying at startup when DATABASE_URL
# is temporarily unavailable or misconfigured.
_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


def _database_url_without_asyncpg_ssl_options(
    database_url: str,
) -> tuple[str, str | None, str | None]:
    """Move libpq-style SSL query params out of the asyncpg SQLAlchemy URL."""
    parsed = urlsplit(database_url)
    if parsed.scheme in {"postgres", "postgresql"}:
        parsed = parsed._replace(scheme="postgresql+asyncpg")

    sslmode: str | None = None
    sslrootcert: str | None = None
    found_ssl_options = False
    query_params: list[tuple[str, str]] = []

    for key, value in parse_qsl(parsed.query, keep_blank_values=True):
        normalized_key = key.lower()
        if normalized_key == "sslmode":
            sslmode = value
            found_ssl_options = True
        elif normalized_key == "sslrootcert":
            sslrootcert = value
            found_ssl_options = True
        else:
            query_params.append((key, value))

    if not found_ssl_options:
        return database_url, None, None

    clean_url = urlunsplit(
        (
            parsed.scheme,
            parsed.netloc,
            parsed.path,
            urlencode(query_params),
            parsed.fragment,
        )
    )
    return clean_url, sslmode, sslrootcert


def _is_aiven_postgres_url(database_url: str) -> bool:
    hostname = urlsplit(database_url).hostname or ""
    return "aivencloud.com" in hostname


def _make_asyncpg_ssl_context(
    ssl_mode: str,
    ca_file: str = "",
) -> ssl.SSLContext | str | bool:
    if ssl_mode in {"disable", "disabled", "false", "0", "none"}:
        return False

    if ssl_mode in {"verify-ca", "verify-full"}:
        if not ca_file:
            raise ValueError(
                "DATABASE_SSL_CA_FILE or AIVEN_CA_CERT_PATH is required when "
                "DATABASE_SSL_MODE is verify-ca or verify-full."
            )
        if not Path(ca_file).is_file():
            raise ValueError(
                "DATABASE_SSL_CA_FILE or AIVEN_CA_CERT_PATH must point to an "
                f"existing CA certificate file when DATABASE_SSL_MODE is {ssl_mode}."
            )
        context = ssl.create_default_context(
            ssl.Purpose.SERVER_AUTH,
            cafile=ca_file,
        )
        context.check_hostname = ssl_mode == "verify-full"
        context.verify_mode = ssl.CERT_REQUIRED
        return context

    if ssl_mode in {"require", "required", "true", "1"}:
        context = ssl.create_default_context(ssl.Purpose.SERVER_AUTH)
        context.check_hostname = False
        context.verify_mode = ssl.CERT_NONE
        return context

    return ssl_mode


def get_database_url() -> str:
    if not settings.database_url:
        raise ValueError("DATABASE_URL environment variable is required and must not be empty.")
    database_url, _, _ = _database_url_without_asyncpg_ssl_options(
        settings.database_url
    )
    return database_url


def get_asyncpg_connect_args() -> dict[str, Any]:
    (
        database_url,
        url_sslmode,
        url_sslrootcert,
    ) = _database_url_without_asyncpg_ssl_options(
        settings.database_url
    )
    ssl_mode = url_sslmode or settings.database_ssl_mode

    if ssl_mode == "auto":
        if not _is_aiven_postgres_url(database_url):
            return {}
        ssl_mode = "verify-full"

    return {
        "ssl": _make_asyncpg_ssl_context(
            ssl_mode,
            url_sslrootcert or settings.database_ssl_ca_file,
        )
    }


def get_engine() -> AsyncEngine:
    """Return (and lazily create) the shared async engine."""
    global _engine
    if _engine is None:
        db_url = get_database_url()
        host = urlsplit(db_url).hostname or "<unknown>"
        logger.info("Creating database engine for host: %s", host)
        _engine = create_async_engine(
            db_url,
            echo=settings.debug,
            pool_pre_ping=True,
            pool_size=10,
            max_overflow=20,
            pool_timeout=30,
            pool_recycle=290,
            connect_args=get_asyncpg_connect_args(),
        )
    return _engine


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    """Return (and lazily create) the shared session factory."""
    global _session_factory
    if _session_factory is None:
        _session_factory = async_sessionmaker(
            get_engine(),
            class_=AsyncSession,
            expire_on_commit=False,
        )
    return _session_factory


# ---------------------------------------------------------------------------
# Backwards-compatible module-level names.
# These are properties in disguise: accessing them triggers lazy init.
# Code that does ``from app.core.database import AsyncSessionLocal`` will get
# the factory object once the engine has been created via get_engine().
# ---------------------------------------------------------------------------
class _LazySessionLocal:
    """Proxy that forwards attribute access to the real session factory."""

    def __call__(self, *args: Any, **kwargs: Any):
        return get_session_factory()(*args, **kwargs)

    def __getattr__(self, name: str):
        return getattr(get_session_factory(), name)


AsyncSessionLocal = _LazySessionLocal()


async def get_db() -> AsyncGenerator[AsyncSession, Any]:
    async with get_session_factory()() as session:
        yield session


async def verify_database_connection() -> int:
    async with get_engine().connect() as connection:
        result = await connection.execute(text("SELECT 1"))
        return result.scalar_one()


async def wait_for_db(max_retries: int = 3) -> None:
    """Wait for the database to become reachable, with exponential back-off.

    Raises a ``RuntimeError`` with an actionable message after *max_retries*
    failed attempts.  DNS resolution failures (``socket.gaierror``) are caught
    explicitly so operators see a clear hint about misconfigured ``DATABASE_URL``
    rather than a deep SQLAlchemy / asyncpg traceback.
    """
    db_url = get_database_url()
    host = urlsplit(db_url).hostname or "<unknown>"

    for attempt in range(1, max_retries + 1):
        try:
            await verify_database_connection()
            logger.info("Database connection established (host=%s)", host)
            return
        except Exception as exc:
            # Unwrap chained exceptions to find the root cause.
            root = exc
            while root.__cause__ is not None:
                root = root.__cause__

            if isinstance(root, socket.gaierror):
                logger.error(
                    "[DB] DNS resolution failed for host '%s' "
                    "(attempt %d/%d). "
                    "Check that DATABASE_URL is set correctly in the Render "
                    "environment and that the database instance is running. "
                    "Error: %s",
                    host,
                    attempt,
                    max_retries,
                    root,
                )
            else:
                logger.error(
                    "[DB] Connection attempt %d/%d failed (host=%s): %s",
                    attempt,
                    max_retries,
                    host,
                    exc,
                )

            if attempt == max_retries:
                raise RuntimeError(
                    f"Failed to connect to the database after {max_retries} attempts "
                    f"(host={host!r}). "
                    "Ensure DATABASE_URL is set to a reachable PostgreSQL instance."
                ) from exc

            backoff = 2 ** attempt
            logger.info("[DB] Retrying in %ds …", backoff)
            await asyncio.sleep(backoff)
