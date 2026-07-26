from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
import logging
import time

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import accounts, health, providers, trackers
from app.core.config import get_settings
from app.core.database import AsyncSessionLocal
from app.core.logging import configure_logging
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
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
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


app.add_exception_handler(AppException, app_exception_handler)
app.add_exception_handler(RequestValidationError, request_validation_exception_handler)
app.add_exception_handler(Exception, unhandled_exception_handler)

app.include_router(health.router, prefix=settings.api_v1_prefix)
app.include_router(providers.router, prefix=settings.api_v1_prefix)
app.include_router(accounts.router, prefix=settings.api_v1_prefix)
app.include_router(trackers.router, prefix=settings.api_v1_prefix)
