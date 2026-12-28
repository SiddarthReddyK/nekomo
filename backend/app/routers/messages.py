import json
from datetime import timedelta
from uuid import UUID, uuid4

from anyio import CancelScope, to_thread
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.database import engine, get_db
from app.models import Chat, Message, User
from app.routers.auth import get_current_user
from app.services.llm import stream_reply
from app.schemas import MessageCreateRequest, MessageResponse

import logging

router = APIRouter(prefix="/api/chats", tags=["Messages"])
logger = logging.getLogger(__name__)

MESSAGE_LIMIT = 10
RATE_LIMIT_WINDOW = 60

class ChatStreamingResponse(StreamingResponse):
    def __init__(self, generator, **kwargs):
        self.generator = generator
        super().__init__(generator, **kwargs)

    async def __call__(self, scope, receive, send):
        try:
            await super().__call__(scope, receive, send)
        finally:
            with CancelScope(shield=True):
                await to_thread.run_sync(self.generator.close)

def sse_event(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"

@router.post("/{chat_id}/messages")
def send_message(
    chat_id: UUID,
    data: MessageCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user_id = current_user.id

    db.rollback()

    db.scalar(
        select(User.id)
        .where(User.id == user_id)
        .with_for_update()
    )

    chat = db.scalar(
        select(Chat)
        .where(
            Chat.id == chat_id,
            Chat.user_id == user_id,
        )
        .with_for_update()
    )

    if chat is None:
        raise HTTPException(
            status_code=404,
            detail="Chat not found",
        )

    current_time = db.scalar(select(func.now()))

    window_start = current_time - timedelta(
        seconds=RATE_LIMIT_WINDOW
    )

    recent_count = db.scalar(
        select(func.count(Message.id))
        .join(Chat)
        .where(
            Chat.user_id == user_id,
            Message.role == "user",
            Message.created_at > window_start,
        )
    )

    if recent_count >= MESSAGE_LIMIT:
        raise HTTPException(
            status_code=429,
            detail="Too many messages. Please try again shortly.",
        )
    
    last_seq = db.scalar(
        select(func.max(Message.seq))
        .where(Message.chat_id == chat_id)
    ) or 0

    user_message = Message(
        chat_id=chat_id,
        role="user",
        content=data.content.strip(),
        status="complete",
        seq=last_seq + 1,
    )

    db.add(user_message)
    db.flush()

    messages = db.scalars(
        select(Message)
        .where(
            Message.chat_id == chat_id,
            Message.content != "",
        )
        .order_by(Message.seq.desc())
        .limit(20)
    ).all()

    history = [
        {
            "role": message.role,
            "content": message.content,
        }
        for message in reversed(messages)
    ]
    assistant_id = uuid4()

    assistant_message = Message(
        id=assistant_id,
        chat_id=chat_id,
        role="assistant",
        content="",
        status="stopped",
        seq=last_seq + 2,
    )

    db.add(assistant_message)

    chat.updated_at = func.now()

    db.commit()

    def generate():
        pieces = []
        status = "stopped"

        try:
            for piece in stream_reply(history):
                pieces.append(piece)

                yield sse_event("token", {"text": piece})

            if pieces:
                status = "complete"
            else:
                logger.warning("Model returned an empty response")
                status = "error"

        except Exception as error:
            logger.error(
                "Model reply failed: %s, status=%s",
                type(error).__name__,
                getattr(error, "status_code", None)
                or getattr(error, "code", None),
            )
            status = "error"

        finally:
            with Session(engine) as session:
                saved_message = session.scalar(
                    select(Message)
                    .join(Chat)
                    .where(
                        Message.id == assistant_id,
                        Chat.user_id == user_id,
                    )
                )

                if saved_message is not None:
                    saved_message.content = "".join(pieces)
                    saved_message.status = status

                    session.commit()

        if status == "complete":
            yield sse_event(
                "done",
                {"message_id": str(assistant_id)},
            )
            
        elif status == "error":
            yield sse_event(
                "error",
                {"message": "Failed to generate response"},
            )

    return ChatStreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )

@router.get("/{chat_id}/messages", response_model=list[MessageResponse])
def get_messages(
    chat_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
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

    messages = db.scalars(
        select(Message)
        .where(Message.chat_id == chat.id)
        .order_by(Message.seq.asc())
    ).all()

    return messages