from collections import defaultdict
from datetime import date, datetime, timedelta

from fastapi import APIRouter
from sqlalchemy import func, or_, select

from ..db import DB
from ..models import Equipment, EquipmentStatus, Ticket, now
from ..schemas import DashboardOut
from ..security import CurrentUser

router = APIRouter(tags=["dashboard"])
WINDOW_DAYS = 30


def merged_hours(spans: list[tuple[datetime, datetime]]) -> float:
    """Total hours covered, counting overlapping tickets on one device only once."""
    total, reached = 0.0, None
    for start, end in sorted(spans):
        if reached is not None:
            start = max(start, reached)
        if end > start:
            total += (end - start).total_seconds()
            reached = end
    return total / 3600


@router.get("/dashboard", response_model=DashboardOut)
def dashboard(_: CurrentUser, db: DB):
    today, current = date.today(), now()
    since = current - timedelta(days=WINDOW_DAYS)
    soon = today + timedelta(days=WINDOW_DAYS)
    active = Equipment.status != EquipmentStatus.retired
    due = Equipment.next_calibration_on
    totals = db.execute(
        select(
            func.count(),
            func.count().filter(Equipment.status == EquipmentStatus.under_repair),
            func.count().filter(due < today),
            func.count().filter(due.between(today, soon)),
        ).where(active)
    ).one()
    open_tickets = db.scalar(select(func.count(Ticket.id)).where(Ticket.fixed_at.is_(None)))
    mean_seconds = db.scalar(
        select(func.avg(func.extract("epoch", Ticket.fixed_at - Ticket.reported_at))).where(
            Ticket.fixed_at >= since
        )
    )

    spans: dict[tuple[str, int], list] = defaultdict(list)
    rows = db.execute(
        select(Equipment.department, Equipment.id, Ticket.reported_at, Ticket.fixed_at)
        .join(Ticket.equipment)
        .where(Ticket.out_of_service, or_(Ticket.fixed_at.is_(None), Ticket.fixed_at >= since))
    )
    for department, equipment_id, start, end in rows:
        spans[department, equipment_id].append((max(start, since), end or current))
    by_department: dict[str, float] = defaultdict(float)
    for (department, _id), device_spans in spans.items():
        by_department[department] += merged_hours(device_spans)

    return {
        "equipment_total": totals[0],
        "under_repair": totals[1],
        "calibration_overdue": totals[2],
        "calibration_due_soon": totals[3],
        "open_tickets": open_tickets,
        "mean_repair_hours": None if mean_seconds is None else round(float(mean_seconds) / 3600, 1),
        "downtime_hours": round(sum(by_department.values()), 1),
        "downtime_by_department": [
            {"department": name, "hours": round(hours, 1)}
            for name, hours in sorted(by_department.items(), key=lambda pair: -pair[1])
        ],
        "upcoming_calibrations": list(
            db.scalars(select(Equipment).where(active, due <= soon).order_by(due).limit(8))
        ),
    }
