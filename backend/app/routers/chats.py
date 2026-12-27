from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Chat, User
from app.routers.auth import get_current_user
from app.schemas import ChatCreateRequest, ChatResponse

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

