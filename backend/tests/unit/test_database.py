import pytest

from app.core.database import (
    _database_url_without_asyncpg_ssl_options,
    _make_asyncpg_ssl_context,
)


def test_verify_ssl_requires_existing_ca_file() -> None:
    with pytest.raises(ValueError, match="must point to an existing CA certificate file"):
        _make_asyncpg_ssl_context("verify-full", "/path/to/aiven-ca.pem")


def test_postgres_url_is_normalized_to_asyncpg() -> None:
    database_url, sslmode, sslrootcert = _database_url_without_asyncpg_ssl_options(
        "postgres://user:pass@example.aivencloud.com:28466/defaultdb?sslmode=require"
    )

    assert database_url == "postgresql+asyncpg://user:pass@example.aivencloud.com:28466/defaultdb"
    assert sslmode == "require"
    assert sslrootcert is None
