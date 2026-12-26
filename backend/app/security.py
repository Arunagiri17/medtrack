from datetime import UTC, datetime, timedelta
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Request, status
from pwdlib import PasswordHash

from .config import get_settings
from .db import DB
from .models import Role, User

COOKIE = "medtrack_session"
hasher = PasswordHash.recommended()
# Verified when the email is unknown, so response time does not reveal which emails exist.
DUMMY_HASH = hasher.hash("not-a-real-password")


def create_token(user: User) -> str:
    settings = get_settings()
    expires = datetime.now(UTC) + timedelta(hours=settings.session_hours)
    return jwt.encode({"sub": str(user.id), "exp": expires}, settings.jwt_secret, "HS256")


def current_user(request: Request, db: DB) -> User:
    unauthorised = HTTPException(status.HTTP_401_UNAUTHORIZED, "Please sign in")
    try:
        claims = jwt.decode(
            request.cookies.get(COOKIE, ""),
            get_settings().jwt_secret,
            algorithms=["HS256"],
            options={"require": ["sub", "exp"]},
        )
    except jwt.InvalidTokenError:
        raise unauthorised from None
    # The role is read from the database each time, so role changes apply immediately.
    user = db.get(User, int(claims["sub"]))
    if user is None:
        raise unauthorised
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def require(*roles: Role):
    def check(user: CurrentUser) -> User:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Your role cannot do this")
        return user

    return Depends(check)


AdminUser = Annotated[User, require(Role.admin)]
Engineer = Annotated[User, require(Role.admin, Role.technician)]
