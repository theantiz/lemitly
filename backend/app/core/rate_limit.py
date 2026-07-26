"""Rate limiter configuration.

Uses slowapi backed by:
  - Redis (if REDIS_URL is set in env)
  - In-memory (default for development / single-process)
"""

from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import get_settings


def _get_limiter() -> Limiter:
    settings = get_settings()
    if settings.redis_url:
        storage_uri = settings.redis_url
    else:
        storage_uri = "memory://"

    return Limiter(
        key_func=get_remote_address,
        storage_uri=storage_uri,
        default_limits=[],
    )


limiter: Limiter = _get_limiter()
