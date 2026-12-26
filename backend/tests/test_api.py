from datetime import date, datetime, timedelta

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

from app.config import get_settings
from app.lambda_handler import handler
from app.main import create_app
from app.routers.dashboard import merged_hours

VENTILATOR, SPARE = 1, 2  # Seeded devices: one already down, one healthy
TECH, TECH2, STAFF = 2, 3, 4


def report(client, equipment_id=SPARE, out_of_service=True):
    body = {
        "equipment_id": equipment_id,
        "title": "Will not start",
        "description": "No power light",
        "priority": "high",
        "out_of_service": out_of_service,
    }
    response = client.post("/tickets", json=body)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def status_of(client, equipment_id):
    return client.get(f"/equipment/{equipment_id}").json()["status"]


def device(**changes):
    return {
        "asset_tag": "NEW-1",
        "name": "Syringe pump",
        "category": "Infusion",
        "manufacturer": "Flowmed",
        "model": "S1",
        "serial_number": "X1",
        "department": "ICU",
        "calibration_interval_days": 90,
        "last_calibrated_on": str(date.today()),
        **changes,
    }


def test_models_match_migrations():
    command.check(Config("alembic.ini"))


@pytest.mark.parametrize(
    "path", ["/auth/me", "/equipment", "/equipment/1", "/tickets", "/tickets/1", "/dashboard"]
)
def test_sign_in_required(path):
    assert TestClient(create_app()).get(path).status_code == 401


def test_bad_logins_and_forged_cookie():
    client = TestClient(create_app())
    for email in ("admin@medtrack.demo", "nobody@medtrack.demo"):
        response = client.post("/auth/login", json={"email": email, "password": "wrong"})
        assert (response.status_code, response.json()["detail"]) == (401, "Wrong email or password")
    client.cookies.set("medtrack_session", "forged")
    assert client.get("/auth/me").status_code == 401


def test_logout_ends_session(staff):
    assert staff.get("/auth/me").json()["role"] == "staff"
    staff.post("/auth/logout")
    assert staff.get("/auth/me").status_code == 401


def test_full_repair_flow(staff, admin, tech):
    ticket = report(staff)
    assert status_of(staff, SPARE) == "under_repair"
    assert admin.post(f"/tickets/{ticket}/assign", json={"technician_id": TECH}).status_code == 200
    fixed = tech.post(f"/tickets/{ticket}/fix", json={"resolution": "Replaced fuse"})
    assert fixed.json()["status"] == "fixed"
    detail = staff.get(f"/equipment/{SPARE}").json()
    assert detail["status"] == "operational"
    assert detail["services"][0]["kind"] == "repair"
    history = staff.get(f"/tickets/{ticket}").json()["history"]
    assert [h["action"] for h in history] == ["fixed", "assigned", "reported"]


def test_device_stays_down_until_every_blocking_ticket_is_fixed(staff, tech):
    first, second = report(staff), report(staff)
    for ticket, expected in ((first, "under_repair"), (second, "operational")):
        tech.post(f"/tickets/{ticket}/assign", json={"technician_id": TECH})
        tech.post(f"/tickets/{ticket}/fix", json={"resolution": "Done"})
        assert status_of(staff, SPARE) == expected


def test_ticket_permissions(staff, tech, tech2):
    ticket = report(staff)
    url = f"/tickets/{ticket}"
    assert staff.post(f"{url}/assign", json={"technician_id": TECH}).status_code == 403
    assert staff.post(f"{url}/fix", json={"resolution": "x"}).status_code == 403
    assert tech.post(f"{url}/assign", json={"technician_id": TECH2}).status_code == 403
    assert tech.post(f"{url}/fix", json={"resolution": "x"}).status_code == 409
    assert tech.post(f"{url}/assign", json={"technician_id": TECH}).status_code == 200
    assert tech2.post(f"{url}/assign", json={"technician_id": TECH2}).status_code == 409
    assert tech2.post(f"{url}/fix", json={"resolution": "x"}).status_code == 403


def test_assignment_rules(admin, staff):
    ticket = report(staff)
    assert admin.post(f"/tickets/{ticket}/assign", json={"technician_id": STAFF}).status_code == 422
    assert admin.post("/tickets/9999/assign", json={"technician_id": TECH}).status_code == 404


def test_equipment_admin_only(admin, tech, staff):
    for client in (tech, staff):
        assert client.post("/equipment", json=device()).status_code == 403
        assert client.post(f"/equipment/{SPARE}/retire").status_code == 403
    created = admin.post("/equipment", json=device())
    assert created.status_code == 201
    assert created.json()["next_calibration_on"] == str(date.today() + timedelta(days=90))
    assert admin.post("/equipment", json=device()).status_code == 409
    tomorrow = str(date.today() + timedelta(days=1))
    future = device(asset_tag="NEW-2", last_calibrated_on=tomorrow)
    assert admin.post("/equipment", json=future).status_code == 422


def test_retire(admin, staff):
    assert admin.post(f"/equipment/{VENTILATOR}/retire").status_code == 409  # Open ticket
    assert admin.post(f"/equipment/{SPARE}/retire").json()["status"] == "retired"
    body = {"equipment_id": SPARE, "title": "x", "description": "x", "priority": "low"}
    assert staff.post("/tickets", json=body).status_code == 409


def test_calibration_schedule(tech, staff):
    url = f"/equipment/{VENTILATOR}"
    before = tech.get(url).json()["next_calibration_on"]

    def calibrate(client, day):
        body = {"kind": "calibration", "performed_on": str(day), "notes": "ok"}
        return client.post(f"{url}/services", json=body).status_code

    today = date.today()
    assert calibrate(staff, today) == 403
    assert calibrate(tech, today + timedelta(days=1)) == 422
    assert calibrate(tech, today - timedelta(days=900)) == 201
    assert tech.get(url).json()["next_calibration_on"] == before  # Old entry ignored
    assert calibrate(tech, today) == 201
    assert tech.get(url).json()["next_calibration_on"] == str(today + timedelta(days=180))


def test_filters_and_search(staff, tech):
    tags = lambda query: [e["asset_tag"] for e in staff.get(f"/equipment?{query}").json()]  # noqa: E731
    assert tags("calibration=overdue") == ["ER-DEF-001", "ICU-VEN-001", "RAD-USG-001"]
    assert tags("calibration=overdue&status=operational") == ["RAD-USG-001"]
    assert tags("q=ventil") == ["ICU-VEN-001", "ICU-VEN-002"]
    assert tags("q=%25") == []  # A percent sign is text, not a wildcard
    assert tags("status=under_repair") == ["ER-DEF-001", "ICU-VEN-001"]
    assert {t["assigned_to"]["id"] for t in tech.get("/tickets?mine=true").json()} == {TECH}


def test_dashboard(staff):
    data = staff.get("/dashboard").json()
    assert (data["equipment_total"], data["under_repair"], data["open_tickets"]) == (12, 2, 3)
    assert (data["calibration_overdue"], data["calibration_due_soon"]) == (3, 3)
    assert data["mean_repair_hours"] == 18.0  # (30 + 6 + 18) / 3
    assert data["downtime_hours"] == pytest.approx(73, abs=0.2)  # 20 + 5 + 30 + 18


def test_overlapping_downtime_counted_once():
    at = lambda hour: datetime(2026, 1, 1, hour)  # noqa: E731
    assert merged_hours([(at(1), at(5)), (at(2), at(3)), (at(4), at(6)), (at(8), at(9))]) == 6


def test_origin_secret(monkeypatch):
    monkeypatch.setenv("ORIGIN_SECRET", "s3cret")
    get_settings.cache_clear()
    try:
        client = TestClient(create_app())
        assert client.get("/health").status_code == 403
        assert client.get("/health", headers={"X-Origin-Verify": "s3cret"}).status_code == 200
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()


def test_lambda_jobs(admin, monkeypatch):
    assert handler({"job": "health"}, None)["status"] == "ok"
    admin.post("/equipment", json=device())
    handler({"job": "reset_demo"}, None)
    assert len(admin.get("/equipment").json()) == 12
    with pytest.raises(ValueError, match="Unknown job"):
        handler({"job": "nope"}, None)
    monkeypatch.setattr(get_settings(), "demo_mode", False)
    with pytest.raises(RuntimeError, match="DEMO_MODE"):
        handler({"job": "reset_demo"}, None)


def test_lambda_http_event():
    event = {
        "version": "2.0",
        "rawPath": "/health",
        "rawQueryString": "",
        "headers": {"host": "x"},
        "requestContext": {
            "http": {"method": "GET", "path": "/health", "sourceIp": "1.1.1.1"},
            "domainName": "x",
        },
        "isBase64Encoded": False,
    }
    assert handler(event, None)["statusCode"] == 200
