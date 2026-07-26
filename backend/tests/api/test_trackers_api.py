from datetime import UTC, datetime

import pytest


@pytest.mark.asyncio
async def test_tracker_cooldown_lifecycle(api_client):
    account_response = await api_client.post(
        "/api/v1/accounts",
        json={"email": "jay@gmail.com"},
    )
    tracker_id = account_response.json()["data"]["trackers"][0]["id"]
    started_at = datetime(2026, 7, 27, 10, 0, tzinfo=UTC).isoformat()

    start_response = await api_client.post(
        f"/api/v1/trackers/{tracker_id}/start-cooldown",
        json={"last_limit_hit_at": started_at},
    )
    assert start_response.status_code == 200
    started = start_response.json()["data"]
    assert started["status"] == "COOLDOWN"
    assert started["restore_at"] is not None

    clear_response = await api_client.post(f"/api/v1/trackers/{tracker_id}/clear")
    assert clear_response.status_code == 200
    cleared = clear_response.json()["data"]
    assert cleared["status"] == "READY"
    assert cleared["last_limit_hit_at"] is None
    assert cleared["restore_at"] is None
