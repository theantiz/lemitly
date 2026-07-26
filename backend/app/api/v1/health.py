from fastapi import APIRouter

from app.schemas.common import MessageResponse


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
