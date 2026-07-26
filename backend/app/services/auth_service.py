"""AuthService: business logic for all authentication flows.

Security events logged:
  login_success, login_failed, logout, logout_all,
  refresh_success, refresh_reuse_detected, password_changed,
  password_reset_requested, password_reset_success,
  registration_success, registration_failed
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import jwt as pyjwt

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    generate_csrf_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    verify_password,
    validate_antiz_email,
    validate_password_strength,
)
from app.exceptions.custom import (
    InvalidCredentials,
    InvalidEmailDomain,
    InvalidToken,
    UserAlreadyExists,
    UserInactive,
)
from app.models.auth import PasswordResetToken, RefreshSession
from app.models.user import User
from app.repositories.auth_repository import AuthRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserRead,
)


logger = logging.getLogger("lemitly.auth")


class AuthService:
    def __init__(
        self,
        db,  # AsyncSession — avoid circular import at module level
        user_repo: UserRepository,
        auth_repo: AuthRepository,
    ) -> None:
        self.db = db
        self.user_repo = user_repo
        self.auth_repo = auth_repo

    # ── Registration ──────────────────────────────────────────────────────────

    async def register(self, payload: RegisterRequest) -> UserRead:
        """Create a new @antiz.xyz user account."""
        # Domain is already validated by Pydantic; double-check here for defense-in-depth
        try:
            email = validate_antiz_email(payload.email)
        except ValueError as exc:
            logger.warning("registration_failed reason=invalid_domain email=%s", payload.email)
            raise InvalidEmailDomain(str(exc)) from exc

        existing = await self.user_repo.get_by_email(email)
        if existing is not None:
            # Use a generic message to avoid leaking account existence
            logger.warning("registration_failed reason=duplicate email_hash=%s", hash_token(email))
            raise UserAlreadyExists()

        password_hash = hash_password(payload.password)
        user = User(
            email=email,
            password_hash=password_hash,
            is_active=True,
            is_verified=True,  # Internal tool — verification email not required
        )
        await self.user_repo.create(user)
        await self.db.commit()
        logger.info("registration_success user_id=%s", user.id)
        return UserRead.model_validate(user)

    # ── Login ─────────────────────────────────────────────────────────────────

    async def login(
        self,
        payload: LoginRequest,
        user_agent: str | None,
        ip_address: str | None,
    ) -> tuple[TokenResponse, str, str]:
        """Authenticate and create a new session.

        Returns (token_response, raw_refresh_token, csrf_token).
        """
        user = await self.user_repo.get_by_email(payload.email)

        # Always run verify_password (even on None user) to prevent timing attacks
        dummy_hash = "$argon2id$v=19$m=65536,t=3,p=4$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
        ok = verify_password(payload.password, user.password_hash if user else dummy_hash)

        if not user or not ok:
            logger.warning("login_failed reason=invalid_credentials email_hash=%s", hash_token(payload.email))
            raise InvalidCredentials()

        if not user.is_active:
            logger.warning("login_failed reason=inactive user_id=%s", user.id)
            raise UserInactive()

        # Update last_login_at
        await self.user_repo.update_last_login(user)

        # Create refresh session
        raw_token = generate_opaque_token()
        token_hash = hash_token(raw_token)
        family_id = uuid4()
        settings = get_settings()
        expires_at = datetime.now(UTC) + timedelta(days=settings.refresh_token_expire_days)

        session = RefreshSession(
            user_id=user.id,
            token_family_id=family_id,
            token_hash=token_hash,
            expires_at=expires_at,
            user_agent=user_agent,
            ip_address=ip_address,
        )
        await self.auth_repo.create_refresh_session(session)
        await self.db.commit()

        access_token = create_access_token(user.id)
        csrf_token = generate_csrf_token()
        logger.info("login_success user_id=%s", user.id)
        return TokenResponse(access_token=access_token), raw_token, csrf_token

    # ── Token refresh ─────────────────────────────────────────────────────────

    async def refresh(
        self,
        raw_token: str,
        user_agent: str | None,
        ip_address: str | None,
    ) -> tuple[TokenResponse, str, str]:
        """Rotate a refresh token. Returns (token_response, new_raw_token, csrf_token).

        Implements reuse detection: if a revoked token is presented, the entire
        family is revoked and InvalidToken is raised.
        """
        token_hash = hash_token(raw_token)
        session = await self.auth_repo.get_session_by_token_hash(token_hash)

        if session is None:
            logger.warning("refresh_failed reason=token_not_found")
            raise InvalidToken()

        now = datetime.now(UTC)

        # ── Reuse detection ───────────────────────────────────────────────────
        if session.revoked_at is not None:
            logger.warning(
                "refresh_reuse_detected user_id=%s family_id=%s",
                session.user_id,
                session.token_family_id,
            )
            # Revoke the entire token family — potential token theft
            await self.auth_repo.revoke_token_family(session.token_family_id)
            await self.db.commit()
            raise InvalidToken("Token reuse detected. Please log in again.")

        # ── Expiry check ──────────────────────────────────────────────────────
        expires_at = session.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=UTC)
        if expires_at < now:
            await self.auth_repo.revoke_session(session)
            await self.db.commit()
            raise InvalidToken("Refresh token has expired.")

        # ── Rotate: revoke old, create new ───────────────────────────────────
        new_raw = generate_opaque_token()
        new_hash = hash_token(new_raw)
        settings = get_settings()
        new_expires = now + timedelta(days=settings.refresh_token_expire_days)

        new_session = RefreshSession(
            user_id=session.user_id,
            token_family_id=session.token_family_id,
            token_hash=new_hash,
            expires_at=new_expires,
            user_agent=user_agent,
            ip_address=ip_address,
        )
        await self.auth_repo.create_refresh_session(new_session)
        await self.auth_repo.revoke_session(session, replaced_by_id=new_session.id)
        await self.db.commit()

        access_token = create_access_token(session.user_id)
        csrf_token = generate_csrf_token()
        logger.info("refresh_success user_id=%s", session.user_id)
        return TokenResponse(access_token=access_token), new_raw, csrf_token

    # ── Logout ────────────────────────────────────────────────────────────────

    async def logout(self, raw_token: str | None) -> None:
        """Revoke the current refresh session. Idempotent."""
        if not raw_token:
            return
        token_hash = hash_token(raw_token)
        session = await self.auth_repo.get_session_by_token_hash(token_hash)
        if session and session.revoked_at is None:
            await self.auth_repo.revoke_session(session)
            await self.db.commit()
            logger.info("logout user_id=%s", session.user_id)

    async def logout_all(self, user_id: UUID) -> None:
        """Revoke all refresh sessions for the given user."""
        await self.auth_repo.revoke_all_sessions_for_user(user_id)
        await self.db.commit()
        logger.info("logout_all user_id=%s", user_id)

    # ── Change password ───────────────────────────────────────────────────────

    async def change_password(
        self,
        user: User,
        payload: ChangePasswordRequest,
    ) -> None:
        if not verify_password(payload.current_password, user.password_hash):
            raise InvalidCredentials("Current password is incorrect.")
        validate_password_strength(payload.new_password)
        new_hash = hash_password(payload.new_password)
        await self.user_repo.update_password(user, new_hash)
        await self.auth_repo.revoke_all_sessions_for_user(user.id)
        await self.db.commit()
        logger.info("password_changed user_id=%s", user.id)

    # ── Forgot / reset password ───────────────────────────────────────────────

    async def forgot_password(self, payload: ForgotPasswordRequest) -> None:
        """Generate a one-time reset token. Always returns generically."""
        user = await self.user_repo.get_by_email(payload.email)
        if user is None or not user.is_active:
            # Silently succeed — don't reveal account existence
            return

        # Invalidate any existing tokens for this user
        await self.auth_repo.invalidate_all_reset_tokens_for_user(user.id)

        raw_token = generate_opaque_token()
        token_hash = hash_token(raw_token)
        settings = get_settings()
        expires_at = datetime.now(UTC) + timedelta(
            minutes=settings.password_reset_token_expire_minutes
        )

        prt = PasswordResetToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=expires_at,
        )
        await self.auth_repo.create_password_reset_token(prt)
        await self.db.commit()

        # ── Email stub ────────────────────────────────────────────────────────
        # In production: integrate SMTP/SendGrid here.
        # NEVER log the raw token in production logs.
        settings_env = get_settings().app_env
        if settings_env == "development":
            logger.info(
                "password_reset_requested user_id=%s reset_url=%s/reset-password?token=%s",
                user.id,
                get_settings().frontend_url,
                raw_token,
            )
        else:
            logger.info("password_reset_requested user_id=%s", user.id)

    async def reset_password(self, payload: ResetPasswordRequest) -> None:
        """Validate the reset token and set a new password."""
        token_hash = hash_token(payload.token)
        prt = await self.auth_repo.get_reset_token_by_hash(token_hash)

        if prt is None or prt.used_at is not None:
            raise InvalidToken("Invalid or already-used reset token.")

        now = datetime.now(UTC)
        expires_at = prt.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=UTC)
        if expires_at < now:
            raise InvalidToken("Password reset token has expired.")

        user = await self.user_repo.get_by_id(prt.user_id)
        if user is None or not user.is_active:
            raise InvalidToken()

        validate_password_strength(payload.new_password)
        new_hash = hash_password(payload.new_password)
        await self.user_repo.update_password(user, new_hash)
        await self.auth_repo.invalidate_reset_token(prt)
        await self.auth_repo.revoke_all_sessions_for_user(user.id)
        await self.db.commit()
        logger.info("password_reset_success user_id=%s", user.id)
