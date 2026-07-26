import pytest

from app.exceptions.custom import DuplicateAccount
from app.repositories.account_repository import AccountRepository
from app.repositories.provider_repository import ProviderRepository
from app.repositories.tracker_repository import TrackerRepository
from app.schemas.account import AccountCreate
from app.services.account_service import AccountService


@pytest.mark.asyncio
async def test_create_account_creates_tracker_for_each_provider(db_session):
    service = AccountService(
        db_session,
        AccountRepository(db_session),
        ProviderRepository(db_session),
        TrackerRepository(db_session),
    )

    account = await service.create_account(AccountCreate(email="Jay@Gmail.com"))

    assert account.email == "jay@gmail.com"
    assert len(account.trackers) == 3
    assert {tracker.provider.slug for tracker in account.trackers} == {
        "codex",
        "antigravity",
        "cursor",
    }


@pytest.mark.asyncio
async def test_create_account_rejects_duplicate_email(db_session):
    service = AccountService(
        db_session,
        AccountRepository(db_session),
        ProviderRepository(db_session),
        TrackerRepository(db_session),
    )

    await service.create_account(AccountCreate(email="jay@gmail.com"))

    with pytest.raises(DuplicateAccount):
        await service.create_account(AccountCreate(email="jay@gmail.com"))
