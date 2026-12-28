import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

import jwt
from google.auth import exceptions
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from pwdlib import PasswordHash

from app.config import (
    JWT_SECRET,
    JWT_ALGORITHM,
    JWT_EXPIRE_MINUTES,
    GOOGLE_CLIENT_ID,
)

password_hasher = PasswordHash.recommended()

DUMMY_HASH = password_hasher.hash(secrets.token_urlsafe(32))


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, hashed_password: str) -> bool:
    return password_hasher.verify(password, hashed_password)


def create_access_token(user_id: UUID) -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=JWT_EXPIRE_MINUTES)

    payload = {
        "sub": str(user_id),
        "exp": expires_at,
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> UUID | None:
    try:
        payload = jwt.decode(
            token,
            JWT_SECRET,
            algorithms=[JWT_ALGORITHM],
            options={"require": ["sub", "exp"]},
        )

        return UUID(payload["sub"])

    except (jwt.InvalidTokenError, ValueError):
        return None


def verify_google_token(credential: str) -> dict | None:
    if not GOOGLE_CLIENT_ID.strip():
        return None

    try:
        payload = id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            GOOGLE_CLIENT_ID,
        )

        if payload.get("email_verified") is not True:
            return None

        if not payload.get("email") or not payload.get("sub"):
            return None

        return payload

    except exceptions.TransportError:
        raise

    except (ValueError, exceptions.GoogleAuthError):
        return None
