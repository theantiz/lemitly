"""Core security utilities.

Provides:
- Email domain validation (@antiz.xyz only)
- Argon2id password hashing and verification
- JWT access token creation and validation
- Cryptographically secure token generation
- Refresh token hashing (SHA-256)
- CSRF token generation
"""

from __future__ import annotations

import hashlib
import logging
import os
import secrets
from datetime import UTC, datetime, timedelta
from email.utils import parseaddr
from uuid import UUID, uuid4

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.core.config import get_settings


logger = logging.getLogger("lemitly.security")

# ── Argon2id hasher ───────────────────────────────────────────────────────────
_ph = PasswordHasher(
    time_cost=3,        # iterations
    memory_cost=65536,  # 64 MiB
    parallelism=4,
    hash_len=32,
    salt_len=16,
)

ALLOWED_EMAIL_DOMAIN = "antiz.xyz"


# ── Email validation ──────────────────────────────────────────────────────────

def validate_antiz_email(email: str) -> str:
    """Normalize and validate that email belongs to @antiz.xyz.

    Returns the normalized email on success.
    Raises ValueError with a user-safe message on failure.
    """
    email = email.strip().lower()
    # Use parseaddr to extract the actual address part
    _, addr = parseaddr(email)
    if not addr:
        raise ValueError("Invalid email address format.")

    if "@" not in addr:
        raise ValueError("Invalid email address format.")

    local, _, domain = addr.rpartition("@")
    if not local:
        raise ValueError("Invalid email address format.")

    # Exact domain match — rejects subdomains, suffix attacks, etc.
    if domain != ALLOWED_EMAIL_DOMAIN:
        raise ValueError("Only @antiz.xyz email addresses are allowed to register.")

    return addr  # normalized


# ── Password hashing ──────────────────────────────────────────────────────────

def hash_password(plain: str) -> str:
    """Hash a plain-text password using Argon2id. Returns the hash string."""
    return _ph.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    """Return True if plain matches the Argon2id hash. Never raises on mismatch."""
    try:
        return _ph.verify(hashed, plain)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def password_needs_rehash(hashed: str) -> bool:
    """Return True if the hash parameters are outdated and the password should be rehashed."""
    return _ph.check_needs_rehash(hashed)


def validate_password_strength(password: str) -> None:
    """Raise ValueError if password does not meet minimum requirements."""
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if len(password) > 128:
        raise ValueError("Password must not exceed 128 characters.")


# ── Token generation ──────────────────────────────────────────────────────────

def generate_opaque_token(nbytes: int = 32) -> str:
    """Generate a URL-safe, cryptographically secure opaque token."""
    return secrets.token_urlsafe(nbytes)


def hash_token(raw: str) -> str:
    """Return the SHA-256 hex digest of a token. Use for DB storage."""
    return hashlib.sha256(raw.encode()).hexdigest()


def generate_csrf_token() -> str:
    """Generate a 32-byte URL-safe CSRF token."""
    return secrets.token_urlsafe(32)


# ── JWT ───────────────────────────────────────────────────────────────────────

def _signing_key() -> str:
    """Return the key material used for JWT signing."""
    s = get_settings()
    if s.jwt_algorithm == "RS256":
        return s.jwt_private_key
    return s.jwt_secret_key


def _verifying_key() -> str:
    """Return the key material used for JWT verification."""
    s = get_settings()
    if s.jwt_algorithm == "RS256":
        return s.jwt_public_key
    return s.jwt_secret_key


def create_access_token(user_id: UUID) -> str:
    """Create a short-lived JWT access token for the given user."""
    settings = get_settings()
    now = datetime.now(UTC)
    expire = now + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {
        "sub": str(user_id),
        "jti": str(uuid4()),
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "iss": settings.jwt_issuer,
        "aud": settings.jwt_audience,
    }
    return jwt.encode(payload, _signing_key(), algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict:
    """Decode and fully validate a JWT access token.

    Returns the payload dict on success.
    Raises jwt.PyJWTError subclasses on any validation failure.
    """
    settings = get_settings()
    payload = jwt.decode(
        token,
        _verifying_key(),
        algorithms=[settings.jwt_algorithm],
        issuer=settings.jwt_issuer,
        audience=settings.jwt_audience,
        options={"require": ["sub", "jti", "type", "iat", "exp", "iss", "aud"]},
    )
    if payload.get("type") != "access":
        raise jwt.InvalidTokenError("Token type is not 'access'.")
    return payload
