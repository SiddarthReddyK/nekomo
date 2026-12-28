import os

from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.environ["DATABASE_URL"]

JWT_SECRET = os.environ["JWT_SECRET"]
if not JWT_SECRET.strip():
    raise ValueError("Set JWT_SECRET in backend/.env before starting the API")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = 60

GOOGLE_CLIENT_ID = os.environ["GOOGLE_CLIENT_ID"]

LLM_PROVIDER = os.environ["LLM_PROVIDER"]
LLM_MODEL = os.environ["LLM_MODEL"]

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
