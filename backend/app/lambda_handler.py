from mangum import Mangum
from sqlalchemy import text
from sqlalchemy.orm import Session

from .config import get_settings
from .db import get_engine
from .main import create_app
from .seed import reset_demo

http = Mangum(create_app(), lifespan="off")


def handler(event, context):
    # "job" events need lambda:InvokeFunction; web requests always arrive as HTTP events.
    match event.get("job"):
        case "reset_demo":
            with Session(get_engine()) as db:
                reset_demo(db)
            return {"status": "ok"}
        case "health":
            with Session(get_engine()) as db:
                db.execute(text("SELECT 1 FROM users LIMIT 1"))
            return {"status": "ok", "version": get_settings().app_version}
        case None:
            return http(event, context)
        case job:
            raise ValueError(f"Unknown job: {job}")
