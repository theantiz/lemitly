"""FastAPI dependency injection for all routes."""

from __future__ import annotations

import logging

import jwt as pyjwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import decode_access_token
from app.exceptions.custom import InvalidToken, UserInactive
from app.models.user import User
from app.repositories.account_repository import AccountRepository
from app.repositories.auth_repository import AuthRepository
from app.repositories.provider_repository import ProviderRepository
from app.repositories.tracker_repository import TrackerRepository
from app.repositories.user_repository import UserRepository
from app.services.account_service import AccountService
from app.services.auth_service import AuthService
from app.services.provider_service import ProviderService
from app.services.tracker_service import TrackerService


logger = logging.getLogger("lemitly.dependencies")
_bearer = HTTPBearer(auto_error=False)


# ── Auth dependencies ─────────────────────────────────────────────────────────

def get_user_repository(db: AsyncSession = Depends(get_db)) -> UserRepository:
    return UserRepository(db)


def get_auth_repository(db: AsyncSession = Depends(get_db)) -> AuthRepository:
    return AuthRepository(db)


def get_auth_service(
    db: AsyncSession = Depends(get_db),
    user_repo: UserRepository = Depends(get_user_repository),
    auth_repo: AuthRepository = Depends(get_auth_repository),
) -> AuthService:
    return AuthService(db, user_repo, auth_repo)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Validate Bearer JWT and return the authenticated User.

    Raises 401 for any validation failure. Never trusts frontend-supplied user IDs.
    """
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = decode_access_token(credentials.credentials)
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Access token has expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except pyjwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid access token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    from uuid import UUID
    try:
        user_id = UUID(payload["sub"])
    except (KeyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject",
        )

    user_repo = UserRepository(db)
    user = await user_repo.get_by_id(user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    return user


# ── Resource service dependencies (unchanged) ─────────────────────────────────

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
