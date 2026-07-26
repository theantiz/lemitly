from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.provider import Provider


class ProviderRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def list(self) -> Sequence[Provider]:
        result = await self.db.execute(select(Provider).order_by(Provider.name))
        return result.scalars().all()

    async def get_by_slug(self, slug: str) -> Provider | None:
        result = await self.db.execute(select(Provider).where(Provider.slug == slug))
        return result.scalar_one_or_none()

    async def get(self, provider_id: object) -> Provider | None:
        result = await self.db.execute(select(Provider).where(Provider.id == provider_id))
        return result.scalar_one_or_none()

    async def create(self, provider: Provider) -> Provider:
        self.db.add(provider)
        await self.db.flush()
        return provider
