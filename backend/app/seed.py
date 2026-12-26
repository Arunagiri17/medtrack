"""Fictional demo data. Run locally with: python -m app.seed"""

from datetime import date, timedelta

from sqlalchemy import text
from sqlalchemy.orm import Session

from .config import get_settings
from .db import Base, get_engine
from .models import AuditEvent, Equipment, ServiceRecord, Ticket, User, now
from .security import hasher

DEMO_PASSWORD = "medtrack-demo"  # Public on purpose: shown on the sign-in page. gitleaks:allow

USERS = [
    ("admin@medtrack.demo", "Asha Raman", "admin"),
    ("tech@medtrack.demo", "Vikram Nair", "technician"),
    ("tech2@medtrack.demo", "Leela Thomas", "technician"),
    ("staff@medtrack.demo", "Meera Joseph", "staff"),
]

# tag, name, category, maker, model, department, interval in days, days since calibration
DEVICES = [
    ("ICU-VEN-001", "Ventilator", "Respiratory", "Aeris", "V500", "ICU", 180, 195),
    ("ICU-VEN-002", "Ventilator", "Respiratory", "Aeris", "V500", "ICU", 180, 60),
    ("ICU-MON-001", "Patient monitor", "Monitoring", "Vitalis", "M12", "ICU", 365, 350),
    ("ICU-INF-001", "Infusion pump", "Infusion", "Flowmed", "IP-3", "ICU", 180, 171),
    ("ER-DEF-001", "Defibrillator", "Emergency", "Cardion", "D20", "Emergency", 90, 97),
    ("ER-ECG-001", "ECG machine", "Diagnostics", "Cardion", "E12", "Emergency", 365, 120),
    ("OT-ANE-001", "Anaesthesia machine", "Surgical", "Aeris", "A900", "Theatre", 180, 30),
    ("OT-ESU-001", "Electrosurgical unit", "Surgical", "Voltra", "ES-4", "Theatre", 365, 200),
    ("RAD-XRY-001", "Mobile X-ray", "Imaging", "Lumen", "MX-7", "Radiology", 365, 340),
    ("RAD-USG-001", "Ultrasound scanner", "Imaging", "Lumen", "U-Pro", "Radiology", 365, 372),
    ("NIC-INC-001", "Infant incubator", "Neonatal", "Nestra", "N3", "Neonatal", 180, 100),
    ("LAB-CEN-001", "Centrifuge", "Laboratory", "Spinova", "C-16", "Laboratory", 365, 45),
]

# device, title, description, priority, out of service, technician, hours ago, repair hours
TICKETS = [
    (0, "Low tidal volume alarm", "Alarm repeats after self-test.", "critical", True, 1, 20, None),
    (4, "Battery not holding charge", "Drops to 20% in an hour.", "high", True, None, 5, None),
    (3, "Keypad unresponsive", "The stop key needs several presses.", "medium", False, 2, 50, None),
    (8, "Brake slipping", "Unit rolls on the ramp.", "high", True, 1, 240, 30),
    (2, "SpO2 reading intermittent", "Probe drops out.", "medium", False, 2, 400, 6),
    (6, "Vaporiser leak", "Failed the morning leak test.", "critical", True, 1, 600, 18),
]


def seed(db: Session) -> None:
    password_hash = hasher.hash(DEMO_PASSWORD)
    users = [User(email=e, name=n, role=r, password_hash=password_hash) for e, n, r in USERS]
    db.add_all(users)
    today = date.today()
    devices = []
    for i, (tag, name, category, maker, model, dept, interval, age) in enumerate(DEVICES):
        last = today - timedelta(days=age)
        devices.append(
            Equipment(
                asset_tag=tag,
                name=name,
                category=category,
                manufacturer=maker,
                model=model,
                serial_number=f"DEMO-{1000 + i}",
                department=dept,
                calibration_interval_days=interval,
                last_calibrated_on=last,
                next_calibration_on=last + timedelta(days=interval),
                status="operational",
            )
        )
    db.add_all(devices)
    db.flush()

    admin, staff = users[0], users[3]
    for item in devices:
        db.add(
            ServiceRecord(
                equipment_id=item.id,
                kind="calibration",
                performed_on=item.last_calibrated_on,
                performed_by_id=users[1].id,
                notes="Routine calibration passed.",
            )
        )
    for index, title, description, priority, down, tech, hours_ago, repair_hours in TICKETS:
        item = devices[index]
        reported = now() - timedelta(hours=hours_ago)
        assigned = reported + timedelta(hours=1) if tech else None
        fixed = reported + timedelta(hours=repair_hours) if repair_hours else None
        resolution = "Faulty part replaced and function test passed." if fixed else None
        ticket = Ticket(
            equipment_id=item.id,
            title=title,
            description=description,
            priority=priority,
            out_of_service=down,
            status="fixed" if fixed else "assigned" if tech else "reported",
            reported_by_id=staff.id,
            assigned_to_id=users[tech].id if tech else None,
            reported_at=reported,
            assigned_at=assigned,
            fixed_at=fixed,
            resolution=resolution,
        )
        db.add(ticket)
        db.flush()
        if down and not fixed:
            item.status = "under_repair"
        steps = [(staff, "reported", title, reported)]
        if tech:
            steps.append((admin, "assigned", f"Assigned to {users[tech].name}", assigned))
        if fixed:
            steps.append((users[tech], "fixed", resolution, fixed))
            db.add(
                ServiceRecord(
                    equipment_id=item.id,
                    kind="repair",
                    performed_on=fixed.date(),
                    performed_by_id=users[tech].id,
                    notes=resolution,
                )
            )
        for actor, action, detail, at in steps:
            db.add(
                AuditEvent(
                    equipment_id=item.id,
                    ticket_id=ticket.id,
                    actor_id=actor.id,
                    action=action,
                    detail=detail,
                    at=at,
                )
            )


def reset_demo(db: Session) -> None:
    """Replace everything with fresh demo data in one transaction."""
    if not get_settings().demo_mode:
        raise RuntimeError("Refusing to wipe data: DEMO_MODE is off")
    tables = ", ".join(table.name for table in Base.metadata.sorted_tables)
    db.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    seed(db)
    db.commit()


if __name__ == "__main__":
    with Session(get_engine()) as session:
        reset_demo(session)
    print("Demo data loaded")
