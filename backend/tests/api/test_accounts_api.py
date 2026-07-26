import pytest


@pytest.mark.asyncio
async def test_create_and_get_account(api_client):
    create_response = await api_client.post(
        "/api/v1/accounts",
        json={"email": "jay@gmail.com"},
    )

    assert create_response.status_code == 201
    created = create_response.json()["data"]
    assert created["email"] == "jay@gmail.com"
    assert len(created["trackers"]) == 2

    get_response = await api_client.get(f"/api/v1/accounts/{created['id']}")

    assert get_response.status_code == 200
    assert get_response.json()["data"]["id"] == created["id"]


@pytest.mark.asyncio
async def test_duplicate_account_returns_409(api_client):
    await api_client.post("/api/v1/accounts", json={"email": "jay@gmail.com"})
    response = await api_client.post("/api/v1/accounts", json={"email": "jay@gmail.com"})

    assert response.status_code == 409
    assert response.json()["success"] is False


@pytest.mark.asyncio
async def test_delete_account(api_client):
    create_response = await api_client.post(
        "/api/v1/accounts",
        json={"email": "jay@gmail.com"},
    )
    account_id = create_response.json()["data"]["id"]

    delete_response = await api_client.delete(f"/api/v1/accounts/{account_id}")

    assert delete_response.status_code == 200
    assert delete_response.json() == {"success": True, "message": "Account deleted"}
