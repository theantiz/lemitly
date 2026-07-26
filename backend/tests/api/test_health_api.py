import pytest


@pytest.mark.asyncio
async def test_health(api_client):
    response = await api_client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"success": True, "message": "API healthy"}
