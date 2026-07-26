from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import Depends

from app.core.database import get_db
from app.repositories.account_repository import AccountRepository
from app.repositories.provider_repository import ProviderRepository
from app.repositories.tracker_repository import TrackerRepository
from app.services.account_service import AccountService
from app.services.provider_service import ProviderService
from app.services.tracker_service import TrackerService


def get_provider_repository(
    db: AsyncSession = Depends(get_db),
) -> ProviderRepository:
    return ProviderRepository(db)


def get_account_repository(
    db: AsyncSession = Depends(get_db),
) -> AccountRepository:
    return AccountRepository(db)


def get_tracker_repository(
    db: AsyncSession = Depends(get_db),
) -> TrackerRepository:
    return TrackerRepository(db)


def get_provider_service(
    db: AsyncSession = Depends(get_db),
    provider_repository: ProviderRepository = Depends(get_provider_repository),
) -> ProviderService:
    return ProviderService(db, provider_repository)


def get_tracker_service(
    db: AsyncSession = Depends(get_db),
    tracker_repository: TrackerRepository = Depends(get_tracker_repository),
) -> TrackerService:
    return TrackerService(db, tracker_repository)


def get_account_service(
    db: AsyncSession = Depends(get_db),
    account_repository: AccountRepository = Depends(get_account_repository),
    provider_repository: ProviderRepository = Depends(get_provider_repository),
    tracker_repository: TrackerRepository = Depends(get_tracker_repository),
) -> AccountService:
    return AccountService(
        db,
        account_repository,
        provider_repository,
        tracker_repository,
    )
