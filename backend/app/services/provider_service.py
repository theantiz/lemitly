from collections.abc import Sequence
from typing import TypedDict

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.provider import Provider
from app.repositories.provider_repository import ProviderRepository


class DefaultProvider(TypedDict):
    name: str
    slug: str
    cooldown_days: int
    logo: str
    brand_color: str
    website: str | None


DEFAULT_PROVIDERS: tuple[DefaultProvider, ...] = (
    {
        "name": "OpenAI Codex Free tier",
        "slug": "codex",
        "cooldown_days": 30,
        "logo": "",
        "brand_color": "#3B82F6",
        "website": None,
    },
    {
        "name": "Antigravity Free tier",
        "slug": "antigravity",
        "cooldown_days": 7,
        "logo": "",
        "brand_color": "#8B5CF6",
        "website": None,
    },
    {
        "name": "Cursor Free tier",
        "slug": "cursor",
        "cooldown_days": 31,
        "logo": "",
        "brand_color": "#171717",
        "website": None,
    },
)


class ProviderService:
    def __init__(
        self,
        db: AsyncSession,
        provider_repository: ProviderRepository,
    ) -> None:
        self.db = db
        self.provider_repository = provider_repository

    async def list_providers(self) -> Sequence[Provider]:
        return await self.provider_repository.list()

    async def seed_default_providers(self) -> None:
        for provider_data in DEFAULT_PROVIDERS:
            existing = await self.provider_repository.get_by_slug(provider_data["slug"])
            if existing is None:
                await self.provider_repository.create(Provider(**provider_data))
        await self.db.commit()
