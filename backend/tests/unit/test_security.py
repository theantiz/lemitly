import pytest
import jwt
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from app.core.security import (
    validate_antiz_email,
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
    hash_token,
    generate_opaque_token,
)


def test_validate_antiz_email_valid():
    assert validate_antiz_email("user@antiz.xyz") == "user@antiz.xyz"
    assert validate_antiz_email("  USER@antiz.xyz  ") == "user@antiz.xyz"
    assert validate_antiz_email("first.last@antiz.xyz") == "first.last@antiz.xyz"


def test_validate_antiz_email_invalid():
    with pytest.raises(ValueError, match="Only @antiz.xyz email addresses are allowed to register"):
        validate_antiz_email("user@gmail.com")
        
    with pytest.raises(ValueError, match="Only @antiz.xyz email addresses are allowed to register"):
        validate_antiz_email("user@antiz.xyz.com")
        
    with pytest.raises(ValueError, match="Only @antiz.xyz email addresses are allowed to register"):
        validate_antiz_email("user@subdomain.antiz.xyz")
        
    with pytest.raises(ValueError, match="Invalid email address format"):
        validate_antiz_email("not_an_email")


def test_password_hashing():
    password = "secure-password-123"
    hashed = hash_password(password)
    
    assert verify_password(password, hashed)
    assert not verify_password("wrong-password", hashed)
    assert hashed.startswith("$argon2id$")


def test_jwt_creation_and_validation():
    user_id = uuid4()
    token = create_access_token(user_id)
    
    payload = decode_access_token(token)
    assert payload["sub"] == str(user_id)
    assert payload["type"] == "access"
    assert "exp" in payload
    assert "iat" in payload
    assert "jti" in payload


def test_jwt_validation_invalid_token():
    with pytest.raises(jwt.InvalidTokenError):
        decode_access_token("invalid.token.string")


def test_token_hashing():
    raw_token = generate_opaque_token()
    hashed = hash_token(raw_token)
    
    assert len(hashed) == 64  # SHA-256 hex digest length
    assert hashed != raw_token
