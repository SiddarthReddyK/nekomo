from fastapi import APIRouter, Depends, HTTPException, Response, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import JWT_EXPIRE_MINUTES
from app.database import get_db
from app.models import User
from app.schemas import RegisterRequest, LoginRequest, UserResponse
from app.services.auth import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
    DUMMY_HASH,
)

router = APIRouter(prefix="/api/auth", tags=["Auth"])

def get_current_user(
        request: Request,
        db: Session = Depends(get_db),
    ) -> User:
    token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(
            status_code=401,
            detail="Not authenticated",
        )
    user_id = decode_access_token(token)

    if user_id is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token",
        )
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=401,
            detail="User not found",
        )

    return user

# registration endpoint

@router.post("/register", response_model=UserResponse, status_code=201)
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    user = User(
        name=data.name,
        email=data.email,
        password_hash=hash_password(data.password.get_secret_value()),
    )
    db.add(user)

    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()

        if error.orig.args[0] == 1062:
            raise HTTPException(
                status_code=409,
                detail="Email already registered",
            ) from error

        raise
    db.refresh(user)
    return user

# login endpoint

@router.post("/login", response_model=UserResponse)
def login(
    data: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    user = db.scalar(select(User).where(User.email == data.email))

    password = data.password.get_secret_value()

    if user is None or user.password_hash is None:
        verify_password(password, DUMMY_HASH)
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
        )
    if not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
        )

    token = create_access_token(user.id)

    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="lax",
        secure=False,
        max_age=JWT_EXPIRE_MINUTES * 60,
    )
    return user

# current user endpoint

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user

# logout endpoint

@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(
        key="access_token",
        httponly=True,
        samesite="lax",
        secure=False,
    )

    return {"message": "Logged out successfully"}
