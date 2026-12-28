import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@pytest.mark.parametrize(
    "method, path",
    [
        ("GET", "/api/auth/me"),
        ("GET", "/api/chats"),
        ("POST", "/api/chats"),
        ("PATCH", "/api/chats/00000000-0000-0000-0000-000000000001"),
        ("DELETE", "/api/chats/00000000-0000-0000-0000-000000000001"),
        ("GET", "/api/chats/00000000-0000-0000-0000-000000000001/messages"),
        ("POST", "/api/chats/00000000-0000-0000-0000-000000000001/messages"),
    ],
)
def test_protected_routes(method, path):
    response = client.request(method, path)

    assert response.status_code == 401


def test_invalid_registration():
    response = client.post(
        "/api/auth/register",
        json={
            "name": "",
            "email": "invalid-email",
            "password": "",
        },
    )

    assert response.status_code == 422


def test_empty_login():
    response = client.post(
        "/api/auth/login",
        json={},
    )

    assert response.status_code == 422


def test_missing_google_credential():
    response = client.post(
        "/api/auth/google",
        json={},
    )

    assert response.status_code == 422


def test_logout():
    response = client.post("/api/auth/logout")

    assert response.status_code == 200
    assert response.json() == {
        "message": "Logged out successfully"
    }
