import os

os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql://medtrack:medtrack@localhost:5433/medtrack_test"
)
os.environ["JWT_SECRET"] = "test-secret-that-is-long-enough-123"  # gitleaks:allow
os.environ["DEMO_MODE"] = "true"
os.environ.update(COOKIE_SECURE="false", ORIGIN_SECRET="", APP_VERSION="test")

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.db import get_engine
from app.main import create_app
from app.seed import DEMO_PASSWORD, reset_demo


@pytest.fixture(scope="session", autouse=True)
def schema():
    command.upgrade(Config("alembic.ini"), "head")


@pytest.fixture(autouse=True)
def data(schema):
    with Session(get_engine()) as db:
        reset_demo(db)


def sign_in(name: str) -> TestClient:
    client = TestClient(create_app())
    body = {"email": f"{name}@medtrack.demo", "password": DEMO_PASSWORD}
    assert client.post("/auth/login", json=body).status_code == 200
    return client


@pytest.fixture
def admin():
    return sign_in("admin")


@pytest.fixture
def tech():
    return sign_in("tech")


@pytest.fixture
def tech2():
    return sign_in("tech2")


@pytest.fixture
def staff():
    return sign_in("staff")
