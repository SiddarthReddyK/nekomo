from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Chat, User
from app.routers.auth import get_current_user
from app.schemas import (
    ChatCreateRequest,
    ChatRenameRequest,
    ChatResponse,
)

router = APIRouter(prefix="/api/chats", tags=["Chats"])


@router.post("", response_model=ChatResponse, status_code=201)
def create_chat(
    data: ChatCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    chat = Chat(
        user_id=current_user.id,
        title=data.first_message.strip()[:40],
    )
    db.add(chat)
    db.commit()
    db.refresh(chat)

    return chat


@router.get("", response_model=list[ChatResponse])
def list_chats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    chats = db.scalars(
        select(Chat)
        .where(Chat.user_id == current_user.id)
        .order_by(Chat.updated_at.desc(), Chat.id.desc())
    ).all()

    return chats


def get_owned_chat(
    chat_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Chat:
    chat = db.scalar(
        select(Chat)
        .where(
            Chat.id == chat_id,
            Chat.user_id == current_user.id,
        )
    )

    if chat is None:
        raise HTTPException(
            status_code=404,
            detail="Chat not found",
        )

    return chat


@router.patch("/{chat_id}", response_model=ChatResponse)
def rename_chat(
    data: ChatRenameRequest,
    chat: Chat = Depends(get_owned_chat),
    db: Session = Depends(get_db),
):
    chat.title = data.title.strip()

    db.commit()
    db.refresh(chat)

    return chat


@router.delete("/{chat_id}", status_code=204)
def delete_chat(
    chat: Chat = Depends(get_owned_chat),
    db: Session = Depends(get_db),
):
    db.delete(chat)
    db.commit()

    return Response(status_code=204)
