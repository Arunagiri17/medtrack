from collections.abc import Iterator
from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import DeclarativeBase, Session

from .config import get_settings


class Base(DeclarativeBase):
    pass


def normalise_url(url: str) -> str:
    """Neon hands out postgresql:// URLs; SQLAlchemy needs the driver named."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return url


@lru_cache
def get_engine() -> Engine:
    # pre_ping replaces connections that died while Neon was scaled to zero.
    # Prepared statements are off because Neon's pooler may switch server connections.
    return create_engine(
        normalise_url(get_settings().database_url),
        pool_pre_ping=True,
        pool_size=2,
        max_overflow=3,
        connect_args={"prepare_threshold": None, "connect_timeout": 10},
    )


def get_session() -> Iterator[Session]:
    with Session(get_engine(), expire_on_commit=False) as session:
        yield session


DB = Annotated[Session, Depends(get_session)]
