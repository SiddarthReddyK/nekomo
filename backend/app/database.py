from sqlalchemy import create_engine
from app.config import DATABASE_URL
from sqlalchemy.orm import DeclarativeBase, Session

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
)

class Base(DeclarativeBase):
    pass

def get_db():
    with Session(engine) as session:
        yield session

