import pytest


@pytest.mark.asyncio
async def test_create_and_get_account(api_client, auth_headers):
    create_response = await api_client.post(
        "/api/v1/accounts",
        json={"email": "jay@gmail.com"},
        headers=auth_headers,
    )

    assert create_response.status_code == 201
    created = create_response.json()["data"]
    assert created["email"] == "jay@gmail.com"
    assert len(created["trackers"]) == 3

    get_response = await api_client.get(f"/api/v1/accounts/{created['id']}", headers=auth_headers)

    assert get_response.status_code == 200
    assert get_response.json()["data"]["id"] == created["id"]


@pytest.mark.asyncio
async def test_create_account_with_selected_connectors(api_client, auth_headers):
    create_response = await api_client.post(
        "/api/v1/accounts",
        json={"email": "selected@gmail.com", "provider_slugs": ["codex", "cursor"]},
        headers=auth_headers,
    )

    assert create_response.status_code == 201
    created = create_response.json()["data"]
    assert {tracker["provider"]["slug"] for tracker in created["trackers"]} == {
        "codex",
        "cursor",
    }


@pytest.mark.asyncio
async def test_update_account_connectors(api_client, auth_headers):
    create_response = await api_client.post(
        "/api/v1/accounts",
        json={"email": "editable@gmail.com", "provider_slugs": ["codex"]},
        headers=auth_headers,
    )
    account_id = create_response.json()["data"]["id"]

    update_response = await api_client.patch(
        f"/api/v1/accounts/{account_id}",
        json={"provider_slugs": ["antigravity", "cursor"]},
        headers=auth_headers,
    )

    assert update_response.status_code == 200
    updated = update_response.json()["data"]
    assert {tracker["provider"]["slug"] for tracker in updated["trackers"]} == {
        "antigravity",
        "cursor",
    }


@pytest.mark.asyncio
async def test_duplicate_account_returns_409(api_client, auth_headers):
    await api_client.post("/api/v1/accounts", json={"email": "jay@gmail.com"}, headers=auth_headers)
    response = await api_client.post("/api/v1/accounts", json={"email": "jay@gmail.com"}, headers=auth_headers)

    assert response.status_code == 409
    assert response.json()["success"] is False


@pytest.mark.asyncio
async def test_delete_account(api_client, auth_headers):
    create_response = await api_client.post(
        "/api/v1/accounts",
        json={"email": "jay@gmail.com"},
        headers=auth_headers,
    )
    account_id = create_response.json()["data"]["id"]

    delete_response = await api_client.delete(f"/api/v1/accounts/{account_id}", headers=auth_headers)

    assert delete_response.status_code == 200
    assert delete_response.json() == {"success": True, "message": "Account deleted"}


@pytest.mark.asyncio
async def test_account_isolation(api_client, auth_headers, other_user_headers):
    # User 1 creates an account
    create_response = await api_client.post(
        "/api/v1/accounts",
        json={"email": "jay123@gmail.com"},
        headers=auth_headers,
    )
    assert create_response.status_code == 201
    account_id = create_response.json()["data"]["id"]
    
    # User 2 tries to get it -> 404
    get_response = await api_client.get(f"/api/v1/accounts/{account_id}", headers=other_user_headers)
    assert get_response.status_code == 404
    
    # User 2 tries to list accounts -> doesn't see it
    list_response = await api_client.get("/api/v1/accounts", headers=other_user_headers)
    assert list_response.status_code == 200
    assert len(list_response.json()["data"]) == 0
