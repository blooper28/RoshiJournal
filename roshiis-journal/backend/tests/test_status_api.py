"""Live API tests: hit the running uvicorn on BACKEND_URL (default http://localhost:8001)."""

import uuid
from datetime import datetime


def test_root_says_hello(client):
    response = client.get("/")
    assert response.status_code == 200
    assert response.json() == {"message": "Hello World"}


def test_create_status_check_returns_full_record(client):
    name = f"pytest-{uuid.uuid4().hex[:8]}"
    response = client.post("/status", json={"client_name": name})
    assert response.status_code == 200
    body = response.json()
    assert body["client_name"] == name
    uuid.UUID(body["id"])  # string uuid4, never a Mongo ObjectId
    assert "_id" not in body
    stamp = datetime.fromisoformat(body["timestamp"].replace("Z", "+00:00"))
    assert stamp.tzinfo is not None, "timestamps must carry a UTC offset"


def test_created_status_check_is_listed_newest_first(client):
    name = f"pytest-{uuid.uuid4().hex[:8]}"
    created = client.post("/status", json={"client_name": name}).json()

    response = client.get("/status")
    assert response.status_code == 200
    items = response.json()
    assert isinstance(items, list)
    match = [item for item in items if item["id"] == created["id"]]
    assert match and match[0]["client_name"] == name
    assert all("_id" not in item for item in items)
    stamps = [datetime.fromisoformat(item["timestamp"].replace("Z", "+00:00")) for item in items]
    assert stamps == sorted(stamps, reverse=True)


def test_missing_client_name_is_rejected(client):
    response = client.post("/status", json={})
    assert response.status_code == 422
    assert "detail" in response.json()


def test_empty_client_name_is_rejected(client):
    response = client.post("/status", json={"client_name": ""})
    assert response.status_code == 422


def test_unknown_route_is_404(client):
    assert client.get("/definitely-not-a-route").status_code == 404


async def test_async_client_reaches_status(aclient):
    response = await aclient.get("/status")
    assert response.status_code == 200
