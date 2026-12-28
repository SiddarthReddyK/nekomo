from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr = Field(max_length=255)
    password: SecretStr = Field(min_length=8, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    email: EmailStr


class LoginRequest(BaseModel):
    email: EmailStr = Field(max_length=255)
    password: SecretStr = Field(max_length=128)


class GoogleLoginRequest(BaseModel):
    credential: SecretStr


class ChatCreateRequest(BaseModel):
    first_message: str = Field(
        min_length=1,
        max_length=10000,
        pattern=r"\S",
    )


class ChatResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime


class MessageCreateRequest(BaseModel):
    content: str = Field(
        min_length=1,
        max_length=10000,
        pattern=r"\S",
    )


class MessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    role: Literal["user", "assistant"]
    content: str
    status: Literal["complete", "stopped", "error"]
    seq: int
    created_at: datetime


class ChatRenameRequest(BaseModel):
    title: str = Field(
        min_length=1,
        max_length=255,
        pattern=r"\S",
    )
