from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.account import Account
from app.models.tracker import Tracker


class AccountRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ── User-scoped queries (use these in all authenticated endpoints) ─────────

    async def list_by_user(self, user_id: UUID) -> Sequence[Account]:
        """Return all accounts belonging to the given user."""
        result = await self.db.execute(
            select(Account)
            .where(Account.user_id == user_id)
            .options(selectinload(Account.trackers).selectinload(Tracker.provider))
            .order_by(Account.created_at.desc())
        )
        return result.scalars().unique().all()

    async def get_by_user_and_id(self, user_id: UUID, account_id: UUID) -> Account | None:
        """Fetch an account only if it belongs to the given user (IDOR-safe)."""
        result = await self.db.execute(
            select(Account)
            .where(Account.id == account_id, Account.user_id == user_id)
            .options(selectinload(Account.trackers).selectinload(Tracker.provider))
            .execution_options(populate_existing=True)
        )
        return result.scalars().unique().one_or_none()

    # ── Legacy unscoped queries (kept for internal / admin use only) ──────────

    async def list(self) -> Sequence[Account]:
        result = await self.db.execute(
            select(Account)
            .options(selectinload(Account.trackers).selectinload(Tracker.provider))
            .order_by(Account.created_at.desc())
        )
        return result.scalars().unique().all()

    async def get(self, account_id: UUID) -> Account | None:
        result = await self.db.execute(
            select(Account)
            .where(Account.id == account_id)
            .options(selectinload(Account.trackers).selectinload(Tracker.provider))
        )
        return result.scalars().unique().one_or_none()

    async def get_by_email(self, email: str) -> Account | None:
        result = await self.db.execute(select(Account).where(Account.email == email))
        return result.scalar_one_or_none()

    async def create(self, account: Account) -> Account:
        self.db.add(account)
        await self.db.flush()
        return account

    async def delete(self, account: Account) -> None:
        await self.db.delete(account)
