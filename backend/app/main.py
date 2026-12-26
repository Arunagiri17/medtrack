import hmac

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from .config import get_settings
from .db import DB
from .routers import auth, dashboard, equipment, tickets


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="MedTrack API", version=settings.app_version)

    @app.middleware("http")
    async def guard(request: Request, call_next):
        sent = request.headers.get("x-origin-verify", "")
        if settings.origin_secret and not hmac.compare_digest(
            sent.encode(), settings.origin_secret.encode()
        ):
            return JSONResponse({"detail": "Forbidden"}, 403)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Strict-Transport-Security"] = "max-age=31536000"
        return response

    # Added last so it is outermost and preflight requests are answered first.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.web_origin],
        allow_credentials=True,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )

    @app.get("/health", tags=["health"])
    def health(db: DB):
        db.execute(text("SELECT 1 FROM users LIMIT 1"))
        return {"status": "ok", "version": settings.app_version}

    for module in (auth, equipment, tickets, dashboard):
        app.include_router(module.router)
    return app
