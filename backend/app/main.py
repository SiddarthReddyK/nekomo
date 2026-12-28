from fastapi import FastAPI

from app.routers import auth, chats, messages

app = FastAPI()

app.include_router(auth.router)
app.include_router(chats.router)
app.include_router(messages.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok"}
