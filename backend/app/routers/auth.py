from fastapi import APIRouter, HTTPException, Response, status
from sqlalchemy import select

from ..config import get_settings
from ..db import DB
from ..models import Role, User
from ..schemas import LoginIn, UserOut
from ..security import COOKIE, DUMMY_HASH, AdminUser, CurrentUser, create_token, hasher

router = APIRouter(tags=["auth"])


@router.post("/auth/login", response_model=UserOut)
def login(body: LoginIn, response: Response, db: DB):
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    valid = hasher.verify(body.password, user.password_hash if user else DUMMY_HASH)
    if user is None or not valid:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong email or password")
    settings = get_settings()
    response.set_cookie(
        COOKIE,
        create_token(user),
        max_age=settings.session_hours * 3600,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )
    return user


@router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response):
    response.delete_cookie(
        COOKIE, httponly=True, secure=get_settings().cookie_secure, samesite="lax"
    )


@router.get("/auth/me", response_model=UserOut)
def me(user: CurrentUser):
    return user


@router.get("/technicians", response_model=list[UserOut])
def technicians(_: AdminUser, db: DB):
    return db.scalars(select(User).where(User.role == Role.technician).order_by(User.name))
