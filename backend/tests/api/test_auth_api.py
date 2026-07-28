import pytest
from httpx import AsyncClient

from app.core.config import get_settings


@pytest.mark.asyncio
async def test_register_valid_domain(api_client: AsyncClient):
    response = await api_client.post(
        "/api/v1/auth/register",
        json={"email": "newuser@antiz.xyz", "password": "secure-password"},
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "newuser@antiz.xyz"
    assert data["is_active"] is True
    assert "id" in data
    assert "password_hash" not in data


@pytest.mark.asyncio
async def test_register_invalid_domain(api_client: AsyncClient):
    response = await api_client.post(
        "/api/v1/auth/register",
        json={"email": "hacker@gmail.com", "password": "secure-password"},
    )
    assert response.status_code == 400
    assert "Only @antiz.xyz" in response.json()["message"]


@pytest.mark.asyncio
async def test_register_duplicate(api_client: AsyncClient):
    # test_user is already in the db
    response = await api_client.post(
        "/api/v1/auth/register",
        json={"email": "test@antiz.xyz", "password": "secure-password"},
    )
    assert response.status_code == 409


@pytest.mark.asyncio
async def test_login_success(api_client: AsyncClient):
    response = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "test@antiz.xyz", "password": "secure-password"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert "token_type" in data
    assert "refresh_token" not in data
    assert data["csrf_token"]
    
    # Check cookies
    cookies = response.cookies
    assert "refresh_token" in cookies
    assert "csrf_token" in cookies

    max_age = get_settings().refresh_token_expire_days * 86400
    set_cookie_headers = response.headers.get_list("set-cookie")
    assert any(
        "refresh_token=" in header and f"Max-Age={max_age}" in header
        for header in set_cookie_headers
    )
    assert any(
        "csrf_token=" in header and f"Max-Age={max_age}" in header
        for header in set_cookie_headers
    )


@pytest.mark.asyncio
async def test_login_invalid_password(api_client: AsyncClient):
    response = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "test@antiz.xyz", "password": "wrong-password"},
    )
    assert response.status_code == 401
    assert response.json()["message"] == "Invalid email or password"


@pytest.mark.asyncio
async def test_login_invalid_email(api_client: AsyncClient):
    response = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "nonexistent@antiz.xyz", "password": "secure-password"},
    )
    assert response.status_code == 401
    assert response.json()["message"] == "Invalid email or password"


@pytest.mark.asyncio
async def test_get_me_authenticated(api_client: AsyncClient, auth_headers: dict[str, str]):
    response = await api_client.get("/api/v1/auth/me", headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["email"] == "test@antiz.xyz"


@pytest.mark.asyncio
async def test_get_me_unauthenticated(api_client: AsyncClient):
    response = await api_client.get("/api/v1/auth/me")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_refresh_token(api_client: AsyncClient):
    # 1. Login to get refresh token
    login_resp = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "test@antiz.xyz", "password": "secure-password"},
    )
    assert login_resp.status_code == 200
    
    # The HTTPX client automatically manages cookies, but we need to send the CSRF header manually
    csrf_token = login_resp.cookies.get("csrf_token")
    headers = {"x-csrf-token": csrf_token} if csrf_token else {}
    
    # 2. Refresh the token
    refresh_resp = await api_client.post("/api/v1/auth/refresh", headers=headers)
    assert refresh_resp.status_code == 200
    refresh_data = refresh_resp.json()
    assert "access_token" in refresh_data
    assert refresh_data["csrf_token"]
    assert "refresh_token" not in refresh_data


@pytest.mark.asyncio
async def test_native_login_and_refresh_return_rotated_session_tokens(api_client: AsyncClient):
    native_headers = {"x-client-platform": "capacitor"}

    login_resp = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "test@antiz.xyz", "password": "secure-password"},
        headers=native_headers,
    )
    assert login_resp.status_code == 200
    login_data = login_resp.json()
    assert "access_token" in login_data
    assert login_data["refresh_token"]
    assert login_data["csrf_token"]

    api_client.cookies.clear()
    refresh_resp = await api_client.post(
        "/api/v1/auth/refresh",
        headers={
            **native_headers,
            "x-refresh-token": login_data["refresh_token"],
            "x-csrf-token": login_data["csrf_token"],
        },
    )
    assert refresh_resp.status_code == 200
    refresh_data = refresh_resp.json()
    assert "access_token" in refresh_data
    assert refresh_data["refresh_token"]
    assert refresh_data["csrf_token"]
    assert refresh_data["refresh_token"] != login_data["refresh_token"]


@pytest.mark.asyncio
async def test_refresh_token_reuse_detection(api_client: AsyncClient):
    # 1. Login
    login_resp = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "test@antiz.xyz", "password": "secure-password"},
    )
    csrf_token = login_resp.cookies.get("csrf_token")
    headers = {"x-csrf-token": csrf_token} if csrf_token else {}
    
    # Save the original refresh token by stealing it from the cookie jar
    # Wait, we can't easily extract httpx cookies without doing some work.
    # We can just use the cookie jar directly.
    original_cookies = dict(api_client.cookies)
    
    # 2. Refresh (rotates the token)
    refresh_resp = await api_client.post("/api/v1/auth/refresh", headers=headers)
    assert refresh_resp.status_code == 200
    
    # 3. Restore the old cookies and try to refresh again
    api_client.cookies.clear()
    api_client.cookies.update(original_cookies)
    
    reuse_resp = await api_client.post("/api/v1/auth/refresh", headers=headers)
    assert reuse_resp.status_code == 401
    assert "reuse" in reuse_resp.json()["message"].lower()


@pytest.mark.asyncio
async def test_logout(api_client: AsyncClient):
    login_resp = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "test@antiz.xyz", "password": "secure-password"},
    )
    csrf_token = login_resp.cookies.get("csrf_token")
    headers = {"x-csrf-token": csrf_token} if csrf_token else {}
    
    logout_resp = await api_client.post("/api/v1/auth/logout", headers=headers)
    assert logout_resp.status_code == 200
    
    # Check that cookies are cleared (httpx might keep the empty ones, or drop them)
    # The API should have sent Set-Cookie with max-age=0 or empty value.


@pytest.mark.asyncio
async def test_change_password(api_client: AsyncClient, auth_headers: dict[str, str]):
    login_resp = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "test@antiz.xyz", "password": "secure-password"},
    )
    csrf_token = login_resp.cookies.get("csrf_token")
    headers = auth_headers.copy()
    if csrf_token:
        headers["x-csrf-token"] = csrf_token
        
    change_resp = await api_client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "secure-password", "new_password": "new-secure-password"},
        headers=headers,
    )
    assert change_resp.status_code == 200
    
    # Old password should not work anymore
    login2_resp = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "test@antiz.xyz", "password": "secure-password"},
    )
    assert login2_resp.status_code == 401
    
    # New password should work
    login3_resp = await api_client.post(
        "/api/v1/auth/login",
        json={"email": "test@antiz.xyz", "password": "new-secure-password"},
    )
    assert login3_resp.status_code == 200
