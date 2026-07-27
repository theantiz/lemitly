"""Account endpoints — protected and scoped to the authenticated user."""

from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.api.v1.dependencies import get_account_service, get_current_user
from app.models.user import User
from app.schemas.account import AccountCreate, AccountRead, AccountUpdate
from app.schemas.common import APIResponse, ErrorResponse, MessageResponse
from app.services.account_service import AccountService


router = APIRouter(prefix="/accounts", tags=["Accounts"])


@router.get(
    "",
    response_model=APIResponse[list[AccountRead]],
    summary="List accounts",
    description="Return all Gmail accounts for the authenticated user with nested tracker state.",
    responses={401: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
)
async def list_accounts(
    current_user: User = Depends(get_current_user),
    service: AccountService = Depends(get_account_service),
) -> APIResponse[list[AccountRead]]:
    accounts = await service.list_accounts(user_id=current_user.id)
    return APIResponse(success=True, message="", data=accounts)


@router.get(
    "/{account_id}",
    response_model=APIResponse[AccountRead],
    summary="Get account",
    description="Return one Gmail account by UUID. Returns 404 if not owned by the current user.",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def get_account(
    account_id: UUID,
    current_user: User = Depends(get_current_user),
    service: AccountService = Depends(get_account_service),
) -> APIResponse[AccountRead]:
    account = await service.get_account(account_id, user_id=current_user.id)
    return APIResponse(success=True, message="", data=account)


@router.post(
    "",
    response_model=APIResponse[AccountRead],
    status_code=status.HTTP_201_CREATED,
    summary="Create account",
    description=(
        "Create a Gmail account for the authenticated user and automatically create "
        "one tracker for each configured provider."
    ),
    responses={401: {"model": ErrorResponse}, 409: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def create_account(
    payload: AccountCreate,
    current_user: User = Depends(get_current_user),
    service: AccountService = Depends(get_account_service),
) -> APIResponse[AccountRead]:
    account = await service.create_account(payload, user_id=current_user.id)
    return APIResponse(success=True, message="Account created", data=account)


@router.patch(
    "/{account_id}",
    response_model=APIResponse[AccountRead],
    summary="Update account connectors",
    description="Replace the provider connector checklist for an account owned by the current user.",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def update_account(
    account_id: UUID,
    payload: AccountUpdate,
    current_user: User = Depends(get_current_user),
    service: AccountService = Depends(get_account_service),
) -> APIResponse[AccountRead]:
    account = await service.update_account(account_id, payload, user_id=current_user.id)
    return APIResponse(success=True, message="Account updated", data=account)


@router.delete(
    "/{account_id}",
    response_model=MessageResponse,
    summary="Delete account",
    description="Delete an account owned by the current user and cascade delete its trackers.",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def delete_account(
    account_id: UUID,
    current_user: User = Depends(get_current_user),
    service: AccountService = Depends(get_account_service),
) -> MessageResponse:
    await service.delete_account(account_id, user_id=current_user.id)
    return MessageResponse(success=True, message="Account deleted")
