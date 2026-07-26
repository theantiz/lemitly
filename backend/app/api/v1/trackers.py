from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.v1.dependencies import get_tracker_service
from app.schemas.common import APIResponse, ErrorResponse
from app.schemas.tracker import TrackerCooldownInput, TrackerRead
from app.services.tracker_service import TrackerService


router = APIRouter(prefix="/trackers", tags=["Trackers"])


@router.get(
    "",
    response_model=APIResponse[list[TrackerRead]],
    summary="List trackers",
    description="Return all trackers with backend-calculated cooldown state.",
    responses={500: {"model": ErrorResponse}},
)
async def list_trackers(
    service: TrackerService = Depends(get_tracker_service),
) -> APIResponse[list[TrackerRead]]:
    trackers = await service.list_trackers()
    return APIResponse(success=True, message="", data=trackers)


@router.get(
    "/{tracker_id}",
    response_model=APIResponse[TrackerRead],
    summary="Get tracker",
    description="Return one tracker by UUID with backend-calculated cooldown state.",
    responses={404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def get_tracker(
    tracker_id: UUID,
    service: TrackerService = Depends(get_tracker_service),
) -> APIResponse[TrackerRead]:
    tracker = await service.get_tracker(tracker_id)
    return APIResponse(success=True, message="", data=tracker)


@router.post(
    "/{tracker_id}/start-cooldown",
    response_model=APIResponse[TrackerRead],
    summary="Start cooldown",
    description="Set last_limit_hit_at and calculate restore_at from provider cooldown days.",
    responses={404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def start_cooldown(
    tracker_id: UUID,
    payload: TrackerCooldownInput,
    service: TrackerService = Depends(get_tracker_service),
) -> APIResponse[TrackerRead]:
    tracker = await service.start_cooldown(tracker_id, payload.last_limit_hit_at)
    return APIResponse(success=True, message="Cooldown started", data=tracker)


@router.put(
    "/{tracker_id}/edit-cooldown",
    response_model=APIResponse[TrackerRead],
    summary="Edit cooldown",
    description="Update last_limit_hit_at and recalculate restore_at.",
    responses={404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def edit_cooldown(
    tracker_id: UUID,
    payload: TrackerCooldownInput,
    service: TrackerService = Depends(get_tracker_service),
) -> APIResponse[TrackerRead]:
    tracker = await service.edit_cooldown(tracker_id, payload.last_limit_hit_at)
    return APIResponse(success=True, message="Cooldown updated", data=tracker)


@router.post(
    "/{tracker_id}/restart",
    response_model=APIResponse[TrackerRead],
    summary="Restart cooldown",
    description="Restart cooldown from the current UTC time.",
    responses={404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def restart_tracker(
    tracker_id: UUID,
    service: TrackerService = Depends(get_tracker_service),
) -> APIResponse[TrackerRead]:
    tracker = await service.restart(tracker_id)
    return APIResponse(success=True, message="Cooldown restarted", data=tracker)


@router.post(
    "/{tracker_id}/clear",
    response_model=APIResponse[TrackerRead],
    summary="Clear cooldown",
    description="Clear last_limit_hit_at and restore_at so the tracker is READY.",
    responses={404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def clear_tracker(
    tracker_id: UUID,
    service: TrackerService = Depends(get_tracker_service),
) -> APIResponse[TrackerRead]:
    tracker = await service.clear(tracker_id)
    return APIResponse(success=True, message="Cooldown cleared", data=tracker)
