from datetime import UTC, datetime, timedelta

import pytest

from app.repositories.account_repository import AccountRepository
from app.repositories.provider_repository import ProviderRepository
from app.repositories.tracker_repository import TrackerRepository
from app.schemas.account import AccountCreate
from app.services.account_service import AccountService
from app.services.tracker_service import TrackerService


@pytest.mark.asyncio
async def test_start_cooldown_calculates_restore_at(db_session):
    account_service = AccountService(
        db_session,
        AccountRepository(db_session),
        ProviderRepository(db_session),
        TrackerRepository(db_session),
    )
    tracker_service = TrackerService(db_session, TrackerRepository(db_session))
    account = await account_service.create_account(
        AccountCreate(email="jay@gmail.com"),
        user_id=db_session.test_user.id,
    )
    codex_tracker = next(
        tracker for tracker in account.trackers if tracker.provider.slug == "codex"
    )
    started_at = datetime(2026, 7, 27, 10, 0, tzinfo=UTC)

    tracker = await tracker_service.start_cooldown(codex_tracker.id, started_at)

    assert tracker.status == "COOLDOWN"
    assert tracker.last_limit_hit_at == started_at
    assert tracker.restore_at == started_at + timedelta(days=30)
    assert tracker.remaining_seconds > 0


@pytest.mark.asyncio
async def test_clear_sets_tracker_ready(db_session):
    account_service = AccountService(
        db_session,
        AccountRepository(db_session),
        ProviderRepository(db_session),
        TrackerRepository(db_session),
    )
    tracker_service = TrackerService(db_session, TrackerRepository(db_session))
    account = await account_service.create_account(
        AccountCreate(email="jay@gmail.com"),
        user_id=db_session.test_user.id,
    )
    started_at = datetime(2026, 7, 27, 10, 0, tzinfo=UTC)
    updated = await tracker_service.start_cooldown(account.trackers[0].id, started_at)

    cleared = await tracker_service.clear(updated.id)

    assert cleared.status == "READY"
    assert cleared.last_limit_hit_at is None
    assert cleared.restore_at is None
    assert cleared.remaining_seconds == 0
    assert cleared.progress_percentage == 0
