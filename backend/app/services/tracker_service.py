from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.exceptions.custom import TrackerNotFound, ValidationError
from app.models.tracker import Tracker
from app.repositories.tracker_repository import TrackerRepository
from app.schemas.tracker import TrackerRead
from app.utils.countdown import (
    calculate_progress_percentage,
    calculate_remaining_seconds,
    calculate_status,
)
from app.utils.datetime import add_days, ensure_aware_utc, utc_now


class TrackerService:
    def __init__(
        self,
        db: AsyncSession,
        tracker_repository: TrackerRepository,
    ) -> None:
        self.db = db
        self.tracker_repository = tracker_repository

    async def list_trackers(self) -> list[TrackerRead]:
        trackers = await self.tracker_repository.list()
        return self.serialize_many(trackers)

    async def get_tracker(self, tracker_id: UUID) -> TrackerRead:
        tracker = await self._get_existing_tracker(tracker_id)
        return self.serialize(tracker)

    async def start_cooldown(
        self,
        tracker_id: UUID,
        last_limit_hit_at: datetime,
    ) -> TrackerRead:
        tracker = await self._get_existing_tracker(tracker_id)
        self._set_cooldown(tracker, last_limit_hit_at)
        await self.db.commit()
        await self.db.refresh(tracker, attribute_names=["provider"])
        return self.serialize(tracker)

    async def edit_cooldown(
        self,
        tracker_id: UUID,
        last_limit_hit_at: datetime,
    ) -> TrackerRead:
        return await self.start_cooldown(tracker_id, last_limit_hit_at)

    async def restart(self, tracker_id: UUID) -> TrackerRead:
        return await self.start_cooldown(tracker_id, utc_now())

    async def clear(self, tracker_id: UUID) -> TrackerRead:
        tracker = await self._get_existing_tracker(tracker_id)
        tracker.last_limit_hit_at = None
        tracker.restore_at = None
        await self.db.commit()
        await self.db.refresh(tracker, attribute_names=["provider"])
        return self.serialize(tracker)

    async def _get_existing_tracker(self, tracker_id: UUID) -> Tracker:
        tracker = await self.tracker_repository.get(tracker_id)
        if tracker is None:
            raise TrackerNotFound()
        return tracker

    def _set_cooldown(self, tracker: Tracker, last_limit_hit_at: datetime) -> None:
        try:
            started_at = ensure_aware_utc(last_limit_hit_at)
        except ValueError as exc:
            raise ValidationError(str(exc)) from exc
        tracker.last_limit_hit_at = started_at
        tracker.restore_at = add_days(started_at, tracker.provider.cooldown_days)

    @staticmethod
    def serialize_many(trackers: Sequence[Tracker]) -> list[TrackerRead]:
        return [TrackerService.serialize(tracker) for tracker in trackers]

    @staticmethod
    def serialize(tracker: Tracker) -> TrackerRead:
        provider = tracker.provider
        return TrackerRead(
            id=tracker.id,
            provider=provider,
            status=calculate_status(tracker.restore_at),
            last_limit_hit_at=tracker.last_limit_hit_at,
            restore_at=tracker.restore_at,
            remaining_seconds=calculate_remaining_seconds(tracker.restore_at),
            progress_percentage=calculate_progress_percentage(
                tracker.last_limit_hit_at,
                tracker.restore_at,
                provider.cooldown_days,
            ),
        )
