"""Configure the test process before importing the application."""
import os
import secrets

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.dialects.mysql import MEDIUMTEXT
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.pool import StaticPool


def pytest_configure():
    os.environ.update(
        PYTHON_DOTENV_DISABLED="1",
        DATABASE_URL="sqlite://",
        JWT_SECRET=secrets.token_urlsafe(48),
        GOOGLE_CLIENT_ID="test.invalid",
        LLM_PROVIDER="mock",
        LLM_MODEL="offline",
        GEMINI_API_KEY="",
        GROQ_API_KEY="",
    )


@compiles(MEDIUMTEXT, "sqlite")
def compile_message_text(*args, **kwargs):
    return "TEXT"


@pytest.fixture(autouse=True)
def database(monkeypatch):
    from app import database as db
    from app.routers import messages
    from app.services import auth

    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    # Both the request and the stream finalizer must use this same database.
    monkeypatch.setattr(db, "engine", engine)
    monkeypatch.setattr(messages, "engine", engine)
    monkeypatch.setattr(messages, "stream_reply", lambda history: iter(["Hi", "!"]))

    def unexpected_google_call(*args, **kwargs):
        pytest.fail("Unexpected Google request")

    monkeypatch.setattr(auth.id_token, "verify_oauth2_token", unexpected_google_call)
    db.Base.metadata.create_all(engine)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def client():
    from app.main import app

    with TestClient(app) as browser:
        yield browser
