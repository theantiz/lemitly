from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.api.v1.dependencies import get_account_service
from app.schemas.account import AccountCreate, AccountRead
from app.schemas.common import APIResponse, ErrorResponse, MessageResponse
from app.services.account_service import AccountService


router = APIRouter(prefix="/accounts", tags=["Accounts"])


@router.get(
    "",
    response_model=APIResponse[list[AccountRead]],
    summary="List accounts",
    description="Return all Gmail accounts with nested tracker state.",
    responses={500: {"model": ErrorResponse}},
)
async def list_accounts(
    service: AccountService = Depends(get_account_service),
) -> APIResponse[list[AccountRead]]:
    accounts = await service.list_accounts()
    return APIResponse(success=True, message="", data=accounts)


@router.get(
    "/{account_id}",
    response_model=APIResponse[AccountRead],
    summary="Get account",
    description="Return one Gmail account by UUID with nested tracker state.",
    responses={404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def get_account(
    account_id: UUID,
    service: AccountService = Depends(get_account_service),
) -> APIResponse[AccountRead]:
    account = await service.get_account(account_id)
    return APIResponse(success=True, message="", data=account)


@router.post(
    "",
    response_model=APIResponse[AccountRead],
    status_code=status.HTTP_201_CREATED,
    summary="Create account",
    description=(
        "Create a Gmail account and automatically create one tracker for each "
        "configured provider."
    ),
    responses={409: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def create_account(
    payload: AccountCreate,
    service: AccountService = Depends(get_account_service),
) -> APIResponse[AccountRead]:
    account = await service.create_account(payload)
    return APIResponse(success=True, message="Account created", data=account)


@router.delete(
    "/{account_id}",
    response_model=MessageResponse,
    summary="Delete account",
    description="Delete an account and cascade delete its trackers.",
    responses={404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def delete_account(
    account_id: UUID,
    service: AccountService = Depends(get_account_service),
) -> MessageResponse:
    await service.delete_account(account_id)
    return MessageResponse(success=True, message="Account deleted")
