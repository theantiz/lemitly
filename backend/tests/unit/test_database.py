import pytest

from app.core.database import _make_asyncpg_ssl_context


def test_verify_ssl_requires_existing_ca_file() -> None:
    with pytest.raises(ValueError, match="must point to an existing CA certificate file"):
        _make_asyncpg_ssl_context("verify-full", "/path/to/aiven-ca.pem")
