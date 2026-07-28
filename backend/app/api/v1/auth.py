"""Auth endpoints.

All cookie-writing / session-mutating endpoints require a valid X-CSRF-Token header
when the refresh cookie is present (double-submit cookie CSRF protection).
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Request, Response, status

from app.api.v1.dependencies import get_auth_service, get_current_user
from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.exceptions.custom import InvalidToken
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    ResendVerificationRequest,
    TokenResponse,
    UserRead,
    VerifyEmailRequest,
)
from app.schemas.common import MessageResponse
from app.services.auth_service import AuthService


logger = logging.getLogger("lemitly.auth.api")
router = APIRouter(prefix="/auth", tags=["Auth"])

_REFRESH_COOKIE = "refresh_token"
_CSRF_COOKIE = "csrf_token"
_CSRF_HEADER = "x-csrf-token"
_REFRESH_HEADER = "x-refresh-token"
_NATIVE_CLIENT_HEADER = "x-client-platform"


def _is_native_client(platform: str | None) -> bool:
    return platform == "capacitor"


def _token_response_for_client(
    token_resp: TokenResponse,
    raw_refresh: str,
    csrf_token: str,
    client_platform: str | None,
) -> TokenResponse:
    if not _is_native_client(client_platform):
        return TokenResponse(
            access_token=token_resp.access_token,
            token_type=token_resp.token_type,
            csrf_token=csrf_token,
        )
    return TokenResponse(
        access_token=token_resp.access_token,
        token_type=token_resp.token_type,
        refresh_token=raw_refresh,
        csrf_token=csrf_token,
    )


def _set_refresh_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    kwargs: dict = dict(
        key=_REFRESH_COOKIE,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/api/v1/auth",
        max_age=settings.refresh_token_expire_days * 86400,
    )
    if settings.cookie_domain:
        kwargs["domain"] = settings.cookie_domain
    response.set_cookie(**kwargs)


def _set_csrf_cookie(response: Response, csrf_token: str) -> None:
    """Set a non-HttpOnly CSRF cookie so JS can read and forward it."""
    settings = get_settings()
    kwargs: dict = dict(
        key=_CSRF_COOKIE,
        value=csrf_token,
        httponly=False,  # JS must be able to read this
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
        max_age=settings.refresh_token_expire_days * 86400,
    )
    if settings.cookie_domain:
        kwargs["domain"] = settings.cookie_domain
    response.set_cookie(**kwargs)


def _clear_cookies(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        key=_REFRESH_COOKIE,
        path="/api/v1/auth",
        secure=settings.cookie_secure,
        httponly=True,
        samesite=settings.cookie_samesite,
    )
    response.delete_cookie(
        key=_CSRF_COOKIE,
        path="/",
        secure=settings.cookie_secure,
        httponly=False,
        samesite=settings.cookie_samesite,
    )


def _require_csrf(request: Request, refresh_token: str | None) -> None:
    """Enforce CSRF check when a refresh cookie is present."""
    if not refresh_token:
        return  # No cookie → no CSRF risk
    header_token = request.headers.get(_CSRF_HEADER, "")
    cookie_token = request.cookies.get(_CSRF_COOKIE, "")
    if not header_token or not cookie_token or header_token != cookie_token:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF token missing or invalid",
        )


# ── Registration ──────────────────────────────────────────────────────────────

@router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new @antiz.xyz user",
)
@limiter.limit("10/minute")
async def register(
    request: Request,
    payload: RegisterRequest,
    service: AuthService = Depends(get_auth_service),
) -> UserRead:
    return await service.register(payload)


# ── Login ─────────────────────────────────────────────────────────────────────

@router.post(
    "/login",
    response_model=TokenResponse,
    response_model_exclude_none=True,
    summary="Login and obtain access + refresh tokens",
)
@limiter.limit("10/minute")
async def login(
    request: Request,
    response: Response,
    payload: LoginRequest,
    x_client_platform: str | None = Header(default=None, alias=_NATIVE_CLIENT_HEADER),
    service: AuthService = Depends(get_auth_service),
) -> TokenResponse:
    user_agent = request.headers.get("user-agent")
    client_ip = request.client.host if request.client else None
    token_resp, raw_refresh, csrf_token = await service.login(payload, user_agent, client_ip)
    _set_refresh_cookie(response, raw_refresh)
    _set_csrf_cookie(response, csrf_token)
    return _token_response_for_client(token_resp, raw_refresh, csrf_token, x_client_platform)


# ── Refresh ───────────────────────────────────────────────────────────────────

@router.post(
    "/refresh",
    response_model=TokenResponse,
    response_model_exclude_none=True,
    summary="Rotate refresh token and get a new access token",
)
@limiter.limit("30/minute")
async def refresh_token(
    request: Request,
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=_REFRESH_COOKIE),
    x_refresh_token: str | None = Header(default=None, alias=_REFRESH_HEADER),
    x_client_platform: str | None = Header(default=None, alias=_NATIVE_CLIENT_HEADER),
    service: AuthService = Depends(get_auth_service),
) -> TokenResponse:
    _require_csrf(request, refresh_token)
    raw_refresh_token = refresh_token or (
        x_refresh_token if _is_native_client(x_client_platform) else None
    )
    if not raw_refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token cookie missing",
        )
    token_resp, new_raw, csrf_token = await service.refresh(
        raw_refresh_token,
        request.headers.get("user-agent"),
        request.client.host if request.client else None,
    )
    _set_refresh_cookie(response, new_raw)
    _set_csrf_cookie(response, csrf_token)
    return _token_response_for_client(token_resp, new_raw, csrf_token, x_client_platform)


# ── Logout ────────────────────────────────────────────────────────────────────

@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Logout current device session",
)
async def logout(
    request: Request,
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=_REFRESH_COOKIE),
    x_refresh_token: str | None = Header(default=None, alias=_REFRESH_HEADER),
    x_client_platform: str | None = Header(default=None, alias=_NATIVE_CLIENT_HEADER),
    service: AuthService = Depends(get_auth_service),
) -> MessageResponse:
    _require_csrf(request, refresh_token)
    raw_refresh_token = refresh_token or (
        x_refresh_token if _is_native_client(x_client_platform) else None
    )
    await service.logout(raw_refresh_token)
    _clear_cookies(response)
    return MessageResponse(success=True, message="Logged out successfully")


# ── Logout all ────────────────────────────────────────────────────────────────

@router.post(
    "/logout-all",
    response_model=MessageResponse,
    summary="Logout from all devices",
)
async def logout_all(
    request: Request,
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=_REFRESH_COOKIE),
    current_user: User = Depends(get_current_user),
    service: AuthService = Depends(get_auth_service),
) -> MessageResponse:
    _require_csrf(request, refresh_token)
    await service.logout_all(current_user.id)
    _clear_cookies(response)
    return MessageResponse(success=True, message="Logged out from all devices")


# ── Current user ──────────────────────────────────────────────────────────────

@router.get(
    "/me",
    response_model=UserRead,
    summary="Get current authenticated user",
)
async def get_me(
    current_user: User = Depends(get_current_user),
) -> UserRead:
    return UserRead.model_validate(current_user)


# ── Change password ───────────────────────────────────────────────────────────

@router.post(
    "/change-password",
    response_model=MessageResponse,
    summary="Change password (revokes all sessions)",
)
@limiter.limit("5/minute")
async def change_password(
    request: Request,
    response: Response,
    payload: ChangePasswordRequest,
    refresh_token: str | None = Cookie(default=None, alias=_REFRESH_COOKIE),
    current_user: User = Depends(get_current_user),
    service: AuthService = Depends(get_auth_service),
) -> MessageResponse:
    _require_csrf(request, refresh_token)
    await service.change_password(current_user, payload)
    _clear_cookies(response)
    return MessageResponse(success=True, message="Password changed. Please log in again.")


# ── Forgot password ───────────────────────────────────────────────────────────

@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    summary="Request a password reset email",
)
@limiter.limit("5/minute")
async def forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    service: AuthService = Depends(get_auth_service),
) -> MessageResponse:
    await service.forgot_password(payload)
    return MessageResponse(
        success=True,
        message="If an eligible account exists, a password reset email will be sent.",
    )


# ── Reset password ────────────────────────────────────────────────────────────

@router.post(
    "/reset-password",
    response_model=MessageResponse,
    summary="Reset password using a one-time token",
)
@limiter.limit("5/minute")
async def reset_password(
    request: Request,
    payload: ResetPasswordRequest,
    service: AuthService = Depends(get_auth_service),
) -> MessageResponse:
    await service.reset_password(payload)
    return MessageResponse(success=True, message="Password reset successfully. Please log in.")


# ── Email verification (stub) ─────────────────────────────────────────────────

@router.post(
    "/verify-email",
    response_model=MessageResponse,
    summary="Verify email address (stub — ready for SMTP integration)",
)
async def verify_email(
    payload: VerifyEmailRequest,
) -> MessageResponse:
    # Stub: this internal tool auto-verifies on registration.
    # Implement token validation here when SMTP is integrated.
    return MessageResponse(success=True, message="Email verified.")


@router.post(
    "/resend-verification",
    response_model=MessageResponse,
    summary="Resend verification email (stub)",
)
@limiter.limit("3/minute")
async def resend_verification(
    request: Request,
    payload: ResendVerificationRequest,
) -> MessageResponse:
    # Stub: returns generic response.
    return MessageResponse(
        success=True,
        message="If an account exists, a verification email will be sent.",
    )
