"""AuthRepository: database operations for RefreshSession and PasswordResetToken."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.auth import PasswordResetToken, RefreshSession


class AuthRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ── Refresh Sessions ──────────────────────────────────────────────────────

    async def create_refresh_session(self, session: RefreshSession) -> RefreshSession:
        self.db.add(session)
        await self.db.flush()
        return session

    async def get_session_by_token_hash(self, token_hash: str) -> RefreshSession | None:
        result = await self.db.execute(
            select(RefreshSession).where(RefreshSession.token_hash == token_hash)
        )
        return result.scalar_one_or_none()

    async def get_active_sessions_by_user(self, user_id: UUID) -> list[RefreshSession]:
        result = await self.db.execute(
            select(RefreshSession).where(
                RefreshSession.user_id == user_id,
                RefreshSession.revoked_at.is_(None),
                RefreshSession.expires_at > datetime.now(UTC),
            )
        )
        return list(result.scalars().all())

    async def revoke_session(
        self,
        session: RefreshSession,
        replaced_by_id: UUID | None = None,
    ) -> None:
        session.revoked_at = datetime.now(UTC)
        if replaced_by_id is not None:
            session.replaced_by_id = replaced_by_id
        await self.db.flush()

    async def revoke_all_sessions_for_user(self, user_id: UUID) -> None:
        """Revoke every active refresh session belonging to this user."""
        now = datetime.now(UTC)
        await self.db.execute(
            update(RefreshSession)
            .where(
                RefreshSession.user_id == user_id,
                RefreshSession.revoked_at.is_(None),
            )
            .values(revoked_at=now)
        )
        await self.db.flush()

    async def revoke_token_family(self, token_family_id: UUID) -> None:
        """Revoke all sessions in a token family (reuse detection)."""
        now = datetime.now(UTC)
        await self.db.execute(
            update(RefreshSession)
            .where(
                RefreshSession.token_family_id == token_family_id,
                RefreshSession.revoked_at.is_(None),
            )
            .values(revoked_at=now)
        )
        await self.db.flush()

    # ── Password Reset Tokens ─────────────────────────────────────────────────

    async def create_password_reset_token(self, prt: PasswordResetToken) -> PasswordResetToken:
        self.db.add(prt)
        await self.db.flush()
        return prt

    async def get_reset_token_by_hash(self, token_hash: str) -> PasswordResetToken | None:
        result = await self.db.execute(
            select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
        )
        return result.scalar_one_or_none()

    async def invalidate_reset_token(self, prt: PasswordResetToken) -> None:
        prt.used_at = datetime.now(UTC)
        await self.db.flush()

    async def invalidate_all_reset_tokens_for_user(self, user_id: UUID) -> None:
        now = datetime.now(UTC)
        await self.db.execute(
            update(PasswordResetToken)
            .where(
                PasswordResetToken.user_id == user_id,
                PasswordResetToken.used_at.is_(None),
            )
            .values(used_at=now)
        )
        await self.db.flush()
