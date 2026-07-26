import pytest

from app.repositories.provider_repository import ProviderRepository
from app.services.provider_service import ProviderService


@pytest.mark.asyncio
async def test_provider_service_lists_seeded_providers(db_session):
    service = ProviderService(db_session, ProviderRepository(db_session))

    providers = await service.list_providers()

    assert {provider.slug for provider in providers} == {"antigravity", "codex", "cursor"}
