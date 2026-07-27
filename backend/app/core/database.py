import asyncio
from collections.abc import AsyncGenerator
from pathlib import Path
import ssl
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy import MetaData, text
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.core.config import get_settings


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


engine = create_async_engine(
    get_database_url(),
    echo=settings.debug,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
    pool_timeout=30,
    pool_recycle=290,
    connect_args=get_asyncpg_connect_args(),
)
AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, Any]:
    async with AsyncSessionLocal() as session:
        yield session


async def verify_database_connection() -> int:
    async with engine.connect() as connection:
        result = await connection.execute(text("SELECT 1"))
        return result.scalar_one()


async def wait_for_db(max_retries: int = 3) -> None:
    for attempt in range(1, max_retries + 1):
        try:
            await verify_database_connection()
            return
        except Exception as e:
            if attempt == max_retries:
                raise RuntimeError(f"Failed to connect to the database after {max_retries} attempts") from e
            await asyncio.sleep(2 ** attempt)
