from fastapi import APIRouter, Depends

from app.api.v1.dependencies import get_provider_service
from app.schemas.common import APIResponse, ErrorResponse
from app.schemas.provider import ProviderRead
from app.services.provider_service import ProviderService


router = APIRouter(prefix="/providers", tags=["Providers"])


@router.get(
    "",
    response_model=APIResponse[list[ProviderRead]],
    summary="List providers",
    description="Return all configured SaaS providers and their cooldown defaults.",
    responses={500: {"model": ErrorResponse}},
)
async def list_providers(
    service: ProviderService = Depends(get_provider_service),
) -> APIResponse[list[ProviderRead]]:
    providers = await service.list_providers()
    return APIResponse(success=True, message="", data=list(providers))
