import os
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


def _packaged_version() -> str:
    """The build script writes the commit SHA next to this file."""
    path = Path(__file__).with_name("VERSION")
    return path.read_text().strip() if path.exists() else "dev"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    jwt_secret: str
    web_origin: str = "http://localhost:3000"
    cookie_secure: bool = True
    session_hours: int = 8
    # When set, requests must carry this value in X-Origin-Verify. CloudFront adds it,
    # so the public Lambda URL cannot be used to bypass CloudFront.
    origin_secret: str = ""
    # The nightly reset wipes every table, so it only runs when this is on.
    demo_mode: bool = False
    app_version: str = _packaged_version()


def _load_ssm(prefix: str) -> dict[str, str]:
    """Read secrets from SSM Parameter Store so they never sit in Terraform state."""
    import boto3  # Included in the Lambda runtime

    names = {f"{prefix}/database_url": "database_url", f"{prefix}/jwt_secret": "jwt_secret"}
    response = boto3.client("ssm").get_parameters(Names=list(names), WithDecryption=True)
    if response["InvalidParameters"]:
        raise RuntimeError(f"Missing SSM parameters: {response['InvalidParameters']}")
    return {names[p["Name"]]: p["Value"] for p in response["Parameters"]}


@lru_cache
def get_settings() -> Settings:
    prefix = os.environ.get("SSM_PREFIX")
    return Settings(**(_load_ssm(prefix) if prefix else {}))
