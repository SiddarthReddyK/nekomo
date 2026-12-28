"""HTTP integration checks with real persistence, hashing and session cookies."""
import json
import secrets

import pytest
from google.auth.exceptions import TransportError
from sqlalchemy import func, select

from app.config import GOOGLE_CLIENT_ID
from app.models import Message
from app.routers import messages
from app.services import auth


def register(client, email="alex@example.com"):
    credentials = {"email": email, "password": secrets.token_urlsafe(18)}
    response = client.post("/api/auth/register", json={"name": "Alex", **credentials})
    assert response.status_code == 201
    assert set(response.json()) == {"name", "email", "id"}
    return credentials


def sign_in(client, email="alex@example.com"):
    response = client.post("/api/auth/login", json=register(client, email))
    assert response.status_code == 200
    return response.json()


def new_chat(client):
    text = "A test conversation with a title longer than forty characters"
    result = client.post("/api/chats", json={"first_message": text})
    assert result.status_code == 201
    assert result.json()["title"] == text[:40]
    return "/api/chats/" + result.json()["id"]


def test_account_session(client):
    credentials = register(client)
    duplicate = client.post("/api/auth/register", json={"name": "Alex", **credentials})
    assert duplicate.status_code == 409
    bad = {**credentials, "password": secrets.token_urlsafe(16)}
    assert client.post("/api/auth/login", json=bad).status_code == 401
    login = client.post("/api/auth/login", json=credentials)
    assert login.status_code == 200
    cookie = login.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie
    assert client.get("/api/auth/me").json() == login.json()
    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").status_code == 401


def test_invalid_cookie(client):
    client.cookies.set("access_token", secrets.token_urlsafe())
    assert client.get("/api/auth/me").status_code == 401


def test_expired_session(client, monkeypatch):
    monkeypatch.setattr(auth, "JWT_EXPIRE_MINUTES", -1)
    sign_in(client)
    assert client.get("/api/auth/me").status_code == 401


def google(client, monkeypatch, claims):
    def verify(credential, request, audience):
        assert audience == GOOGLE_CLIENT_ID
        if isinstance(claims, Exception):
            raise claims
        return claims

    monkeypatch.setattr(auth.id_token, "verify_oauth2_token", verify)
    return client.post("/api/auth/google", json={"credential": secrets.token_urlsafe()})


@pytest.mark.parametrize("email,domain,allowed", [
    ("alex@gmail.com", None, True),
    ("alex@example.com", "example.com", True),
    ("alex@example.com", None, False),
])
def test_account_linking(client, monkeypatch, email, domain, allowed):
    credentials = register(client, email)
    claims = dict(email=email, email_verified=True, sub="subject", hd=domain)
    result = google(client, monkeypatch, claims)
    if allowed:
        assert result.status_code == 200
        assert client.get("/api/auth/me").json() == result.json()
        client.post("/api/auth/logout")
        assert google(client, monkeypatch, claims).json() == result.json()
        client.post("/api/auth/logout")
    else:
        assert result.status_code == 409
        assert "log in with your password" in result.json()["detail"]
    assert client.post("/api/auth/login", json=credentials).status_code == (401 if allowed else 200)


def test_google_new_account_and_identity_conflict(client, monkeypatch):
    claims = dict(email="new@gmail.com", email_verified=True, sub="one")
    assert google(client, monkeypatch, claims).status_code == 200
    client.post("/api/auth/logout")
    assert google(client, monkeypatch, dict(claims, sub="two")).status_code == 409
    assert client.get("/api/auth/me").status_code == 401


@pytest.mark.parametrize("claims,expected", [
    (ValueError(), 401),
    (TransportError(), 503),
    (dict(email="a@gmail.com", sub="a", email_verified=False), 401),
])
def test_google_failure(client, monkeypatch, claims, expected):
    assert google(client, monkeypatch, claims).status_code == expected
    assert client.get("/api/auth/me").status_code == 401


def test_chat_lifecycle(client, database):
    sign_in(client)
    path = new_chat(client)
    assert client.patch(path, json={"title": "  "}).status_code == 422
    assert client.patch(path, json={"title": " New "}).json()["title"] == "New"
    assert client.get("/api/chats").json()[0]["title"] == "New"
    url = path + "/messages"
    response = client.post(url, json={"content": "Hello"})
    assert response.headers["content-type"].startswith("text/event-stream")
    events = [block.splitlines() for block in response.text.strip().split("\n\n")]
    assert [event for event, _ in events] == ["event: token", "event: token", "event: done"]
    history = client.get(url).json()
    assert [m["seq"] for m in history] == [1, 2]
    assert [m["content"] for m in history] == ["Hello", "Hi!"]
    assert history[-1]["status"] == "complete"
    assert json.loads(events[-1][1].removeprefix("data: "))["message_id"] == history[-1]["id"]
    assert client.delete(path).status_code == 204
    assert client.get(url).status_code == 404
    with database.connect() as connection:
        assert connection.scalar(select(func.count(Message.id))) == 0


def test_other_user_cannot_access_chat(client):
    sign_in(client)
    path = new_chat(client)
    client.post("/api/auth/logout")
    sign_in(client, "other@example.com")
    assert client.get("/api/chats").json() == []
    assert client.get(path + "/messages").status_code == 404
    assert client.post(path + "/messages", json={"content": "Hi"}).status_code == 404
    assert client.patch(path, json={"title": "New"}).status_code == 404
    assert client.delete(path).status_code == 404


def test_history_and_rate_limit(client, monkeypatch):
    sign_in(client)
    url = new_chat(client) + "/messages"
    seen = []

    def reply(history):
        seen.append(history)
        yield "answer"

    monkeypatch.setattr(messages, "stream_reply", reply)
    monkeypatch.setattr(messages, "MESSAGE_LIMIT", 11)
    for i in range(11):
        assert client.post(url, json={"content": str(i)}).status_code == 200
    assert len(seen[-1]) == 20
    assert seen[-1][0] == {"role": "assistant", "content": "answer"}
    assert seen[-1][-1] == {"role": "user", "content": "10"}
    other = new_chat(client) + "/messages"
    assert client.post(other, json={"content": "wait"}).status_code == 429
    assert client.get(other).json() == []


@pytest.mark.parametrize("mode", ["empty", "failure", "disconnect"])
def test_interrupted_reply(client, monkeypatch, mode):
    sign_in(client)
    url = new_chat(client) + "/messages"

    def interrupted(history):
        if mode != "empty":
            yield "partial"
            raise RuntimeError("provider unavailable")

    monkeypatch.setattr(messages, "stream_reply", interrupted)
    if mode == "disconnect":
        # End the response after one chunk. The real response finalizer closes the generator.
        async def first_chunk(self, send):
            await send({"type": "http.response.start", "status": 200, "headers": []})
            piece = await anext(self.body_iterator)
            await send({"type": "http.response.body", "body": piece.encode()})

        monkeypatch.setattr(messages.ChatStreamingResponse, "stream_response", first_chunk)

    response = client.post(url, json={"content": "test"})
    assert ("event: error" in response.text) == (mode != "disconnect")
    assert "event: done" not in response.text
    saved = client.get(url).json()[-1]
    assert saved["status"] == ("stopped" if mode == "disconnect" else "error")
    assert saved["content"] == ("" if mode == "empty" else "partial")
