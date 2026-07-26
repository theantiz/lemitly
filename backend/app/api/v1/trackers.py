"""Tracker endpoints — protected and scoped to the authenticated user via account ownership."""

from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.v1.dependencies import get_account_repository, get_current_user, get_tracker_service
from app.exceptions.custom import TrackerNotFound
from app.models.user import User
from app.repositories.account_repository import AccountRepository
from app.schemas.common import APIResponse, ErrorResponse
from app.schemas.tracker import TrackerCooldownInput, TrackerRead
from app.services.tracker_service import TrackerService


router = APIRouter(prefix="/trackers", tags=["Trackers"])


async def _assert_tracker_ownership(
    tracker_id: UUID,
    current_user: User,
    tracker_service: TrackerService,
    account_repo: AccountRepository,
) -> None:
    """Raise 404 if the tracker does not belong to the authenticated user.

    Prefers 404 over 403 to avoid leaking existence of other users' trackers.
    """
    tracker = await tracker_service.tracker_repository.get(tracker_id)
    if tracker is None:
        raise TrackerNotFound()
    account = await account_repo.get_by_user_and_id(current_user.id, tracker.account_id)
    if account is None:
        raise TrackerNotFound()  # 404 — do not reveal existence


@router.get(
    "",
    response_model=APIResponse[list[TrackerRead]],
    summary="List trackers",
    description="Return all trackers belonging to the authenticated user's accounts.",
    responses={401: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
)
async def list_trackers(
    current_user: User = Depends(get_current_user),
    service: TrackerService = Depends(get_tracker_service),
    account_repo: AccountRepository = Depends(get_account_repository),
) -> APIResponse[list[TrackerRead]]:
    # Only fetch trackers for accounts owned by current user
    user_accounts = await account_repo.list_by_user(current_user.id)
    account_ids = {a.id for a in user_accounts}

    all_trackers = await service.list_trackers()
    user_trackers = [t for t in all_trackers if t.account_id in account_ids]
    return APIResponse(success=True, message="", data=user_trackers)


@router.get(
    "/{tracker_id}",
    response_model=APIResponse[TrackerRead],
    summary="Get tracker",
    description="Return one tracker by UUID. Returns 404 if not owned by the current user.",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def get_tracker(
    tracker_id: UUID,
    current_user: User = Depends(get_current_user),
    service: TrackerService = Depends(get_tracker_service),
    account_repo: AccountRepository = Depends(get_account_repository),
) -> APIResponse[TrackerRead]:
    await _assert_tracker_ownership(tracker_id, current_user, service, account_repo)
    tracker = await service.get_tracker(tracker_id)
    return APIResponse(success=True, message="", data=tracker)


@router.post(
    "/{tracker_id}/start-cooldown",
    response_model=APIResponse[TrackerRead],
    summary="Start cooldown",
    description="Set last_limit_hit_at and calculate restore_at from provider cooldown days.",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def start_cooldown(
    tracker_id: UUID,
    payload: TrackerCooldownInput,
    current_user: User = Depends(get_current_user),
    service: TrackerService = Depends(get_tracker_service),
    account_repo: AccountRepository = Depends(get_account_repository),
) -> APIResponse[TrackerRead]:
    await _assert_tracker_ownership(tracker_id, current_user, service, account_repo)
    tracker = await service.start_cooldown(tracker_id, payload.last_limit_hit_at)
    return APIResponse(success=True, message="Cooldown started", data=tracker)


@router.put(
    "/{tracker_id}/edit-cooldown",
    response_model=APIResponse[TrackerRead],
    summary="Edit cooldown",
    description="Update last_limit_hit_at and recalculate restore_at.",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def edit_cooldown(
    tracker_id: UUID,
    payload: TrackerCooldownInput,
    current_user: User = Depends(get_current_user),
    service: TrackerService = Depends(get_tracker_service),
    account_repo: AccountRepository = Depends(get_account_repository),
) -> APIResponse[TrackerRead]:
    await _assert_tracker_ownership(tracker_id, current_user, service, account_repo)
    tracker = await service.edit_cooldown(tracker_id, payload.last_limit_hit_at)
    return APIResponse(success=True, message="Cooldown updated", data=tracker)


@router.post(
    "/{tracker_id}/restart",
    response_model=APIResponse[TrackerRead],
    summary="Restart cooldown",
    description="Restart cooldown from the current UTC time.",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def restart_tracker(
    tracker_id: UUID,
    current_user: User = Depends(get_current_user),
    service: TrackerService = Depends(get_tracker_service),
    account_repo: AccountRepository = Depends(get_account_repository),
) -> APIResponse[TrackerRead]:
    await _assert_tracker_ownership(tracker_id, current_user, service, account_repo)
    tracker = await service.restart(tracker_id)
    return APIResponse(success=True, message="Cooldown restarted", data=tracker)


@router.post(
    "/{tracker_id}/clear",
    response_model=APIResponse[TrackerRead],
    summary="Clear cooldown",
    description="Clear last_limit_hit_at and restore_at so the tracker is READY.",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def clear_tracker(
    tracker_id: UUID,
    current_user: User = Depends(get_current_user),
    service: TrackerService = Depends(get_tracker_service),
    account_repo: AccountRepository = Depends(get_account_repository),
) -> APIResponse[TrackerRead]:
    await _assert_tracker_ownership(tracker_id, current_user, service, account_repo)
    tracker = await service.clear(tracker_id)
    return APIResponse(success=True, message="Cooldown cleared", data=tracker)
