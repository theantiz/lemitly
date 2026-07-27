from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.tracker import Tracker


class TrackerRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def list(self) -> Sequence[Tracker]:
        result = await self.db.execute(
            select(Tracker)
            .options(selectinload(Tracker.provider))
            .order_by(Tracker.created_at.desc())
        )
        return result.scalars().unique().all()

    async def get(self, tracker_id: UUID) -> Tracker | None:
        result = await self.db.execute(
            select(Tracker)
            .where(Tracker.id == tracker_id)
            .options(selectinload(Tracker.provider))
        )
        return result.scalars().unique().one_or_none()

    async def create(self, tracker: Tracker) -> Tracker:
        self.db.add(tracker)
        await self.db.flush()
        return tracker

    async def delete(self, tracker: Tracker) -> None:
        await self.db.delete(tracker)
