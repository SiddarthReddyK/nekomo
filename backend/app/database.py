from sqlalchemy import create_engine
from app.config import DATABASE_URL
from sqlalchemy.orm import DeclarativeBase

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
)

class Base(DeclarativeBase):
    pass
