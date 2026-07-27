from collections.abc import Sequence
from uuid import UUID

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.exceptions.custom import AccountNotFound, DuplicateAccount, ProviderNotFound
from app.models.account import Account
from app.models.provider import Provider
from app.models.tracker import Tracker
from app.repositories.account_repository import AccountRepository
from app.repositories.provider_repository import ProviderRepository
from app.repositories.tracker_repository import TrackerRepository
from app.schemas.account import AccountCreate, AccountRead, AccountUpdate
from app.services.tracker_service import TrackerService


class AccountService:
    def __init__(
        self,
        db: AsyncSession,
        account_repository: AccountRepository,
        provider_repository: ProviderRepository,
        tracker_repository: TrackerRepository,
    ) -> None:
        self.db = db
        self.account_repository = account_repository
        self.provider_repository = provider_repository
        self.tracker_repository = tracker_repository

    async def list_accounts(self, user_id: UUID) -> list[AccountRead]:
        """Return accounts owned by the given user."""
        accounts = await self.account_repository.list_by_user(user_id)
        return self._serialize_many(accounts)

    async def get_account(self, account_id: UUID, user_id: UUID) -> AccountRead:
        """Return account by ID, scoped to user (raises 404 if not found or not owned)."""
        account = await self.account_repository.get_by_user_and_id(user_id, account_id)
        if account is None:
            raise AccountNotFound()
        return self._serialize(account)

    async def create_account(self, payload: AccountCreate, user_id: UUID) -> AccountRead:
        email = payload.email.lower()
        existing = await self.account_repository.get_by_email(email)
        if existing is not None:
            raise DuplicateAccount()

        providers = await self._providers_for_slugs(payload.provider_slugs)

        account = Account(email=email, nickname=payload.nickname, user_id=user_id)
        try:
            await self.account_repository.create(account)
            for provider in providers:
                await self.tracker_repository.create(
                    Tracker(account_id=account.id, provider_id=provider.id)
                )
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            raise DuplicateAccount() from exc

        created = await self.account_repository.get_by_user_and_id(user_id, account.id)
        if created is None:
            raise AccountNotFound()
        return self._serialize(created)

    async def update_account(
        self,
        account_id: UUID,
        payload: AccountUpdate,
        user_id: UUID,
    ) -> AccountRead:
        account = await self.account_repository.get_by_user_and_id(user_id, account_id)
        if account is None:
            raise AccountNotFound()

        providers = await self._providers_for_slugs(payload.provider_slugs)
        provider_by_slug = {provider.slug: provider for provider in providers}
        selected_slugs = set(provider_by_slug)
        existing_by_slug = {tracker.provider.slug: tracker for tracker in account.trackers}

        for slug, tracker in existing_by_slug.items():
            if slug not in selected_slugs:
                await self.tracker_repository.delete(tracker)

        for slug, provider in provider_by_slug.items():
            if slug not in existing_by_slug:
                await self.tracker_repository.create(
                    Tracker(account_id=account.id, provider_id=provider.id)
                )

        await self.db.commit()
        updated = await self.account_repository.get_by_user_and_id(user_id, account.id)
        if updated is None:
            raise AccountNotFound()
        return self._serialize(updated)

    async def delete_account(self, account_id: UUID, user_id: UUID) -> None:
        account = await self.account_repository.get_by_user_and_id(user_id, account_id)
        if account is None:
            raise AccountNotFound()
        await self.account_repository.delete(account)
        await self.db.commit()

    async def _providers_for_slugs(
        self,
        provider_slugs: list[str] | None,
    ) -> list[Provider]:
        providers = list(await self.provider_repository.list())
        if not providers:
            raise ProviderNotFound("No providers are configured")

        if provider_slugs is None:
            return providers

        provider_by_slug = {provider.slug: provider for provider in providers}
        missing_slugs = [
            slug for slug in provider_slugs if slug not in provider_by_slug
        ]
        if missing_slugs:
            raise ProviderNotFound(
                f"Unknown provider connector: {', '.join(missing_slugs)}"
            )

        return [provider_by_slug[slug] for slug in provider_slugs]

    @staticmethod
    def _serialize_many(accounts: Sequence[Account]) -> list[AccountRead]:
        return [AccountService._serialize(account) for account in accounts]

    @staticmethod
    def _serialize(account: Account) -> AccountRead:
        return AccountRead(
            id=account.id,
            email=account.email,
            nickname=account.nickname,
            created_at=account.created_at,
            updated_at=account.updated_at,
            trackers=TrackerService.serialize_many(account.trackers),
        )
