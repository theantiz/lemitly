from fastapi import APIRouter, HTTPException

from app.schemas.common import MessageResponse
from app.core.database import verify_database_connection


router = APIRouter(prefix="/health", tags=["Health"])


@router.get(
    "",
    response_model=MessageResponse,
    summary="Health check",
    description="Returns the current API health status.",
    responses={200: {"description": "API is healthy"}},
)
async def health_check() -> MessageResponse:
    return MessageResponse(success=True, message="API healthy")


@router.get(
    "/db",
    response_model=MessageResponse,
    summary="Database health check",
    description="Runs a trivial query to test database connectivity.",
)
async def db_health_check() -> MessageResponse:
    try:
        await verify_database_connection()
        return MessageResponse(success=True, message="Database healthy")
    except Exception:
        raise HTTPException(status_code=503, detail="Database connection failed")
