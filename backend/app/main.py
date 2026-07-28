from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
import logging
import time

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded as SlowApiRateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.api.v1 import accounts, auth, health, providers, trackers
from app.core.config import get_settings
from app.core.database import AsyncSessionLocal, wait_for_db
from app.core.logging import configure_logging
from app.core.rate_limit import limiter
from app.exceptions.custom import AppException
from app.exceptions.handlers import (
    app_exception_handler,
    request_validation_exception_handler,
    unhandled_exception_handler,
)
from app.repositories.provider_repository import ProviderRepository
from app.services.provider_service import ProviderService


settings = get_settings()
configure_logging(settings)
logger = logging.getLogger("lemitly.main")


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    logger.info("Starting Lemitly API")
    await wait_for_db()
    async with AsyncSessionLocal() as db:
        service = ProviderService(db, ProviderRepository(db))
        await service.seed_default_providers()
    yield
    logger.info("Shutting down Lemitly API")


app = FastAPI(
    title="Lemitly API",
    description="Production FastAPI backend for Lemitly cooldown trackers.",
    version="1.0.0",
    lifespan=lifespan,
    # Disable debug/docs in production
    docs_url="/docs" if settings.debug or settings.app_env == "development" else None,
    redoc_url="/redoc" if settings.debug or settings.app_env == "development" else None,
)

# ── Rate limiter ──────────────────────────────────────────────────────────────
app.state.limiter = limiter
app.add_exception_handler(SlowApiRateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

# ── CORS ──────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=[
        "Authorization",
        "Content-Type",
        "Accept",
        "X-CSRF-Token",
        "X-Requested-With",
        # Capacitor native client headers
        "X-Client-Platform",
        "X-Refresh-Token",
    ],
    expose_headers=["X-Request-ID"],
    max_age=600,  # Cache preflight for 10 min
)


# ── Security headers ──────────────────────────────────────────────────────────
@app.middleware("http")
async def security_headers(request: Request, call_next) -> Response:
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    if settings.cookie_secure:
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload"
    return response


# ── Request logging ───────────────────────────────────────────────────────────
@app.middleware("http")
async def log_requests(request: Request, call_next) -> Response:
    started = time.perf_counter()
    logger.info("Request %s %s", request.method, request.url.path)
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - started) * 1000
    logger.info(
        "Response %s %s %s %.2fms",
        request.method,
        request.url.path,
        response.status_code,
        elapsed_ms,
    )
    return response


# ── Exception handlers ────────────────────────────────────────────────────────
app.add_exception_handler(AppException, app_exception_handler)
app.add_exception_handler(RequestValidationError, request_validation_exception_handler)
app.add_exception_handler(Exception, unhandled_exception_handler)

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(health.router, prefix=settings.api_v1_prefix)
app.include_router(auth.router, prefix=settings.api_v1_prefix)
app.include_router(providers.router, prefix=settings.api_v1_prefix)
app.include_router(accounts.router, prefix=settings.api_v1_prefix)
app.include_router(trackers.router, prefix=settings.api_v1_prefix)
