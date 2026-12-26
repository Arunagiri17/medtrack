from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from .models import EquipmentStatus, Priority, Role, ServiceKind, TicketStatus


def text(max_length: int):
    return Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=max_length)
    ]


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class LoginIn(BaseModel):
    email: text(254)
    password: Annotated[str, Field(min_length=1, max_length=128)]


class UserOut(Out):
    id: int
    name: str
    role: Role


class EquipmentIn(BaseModel):
    asset_tag: text(30)
    name: text(120)
    category: text(60)
    manufacturer: text(80)
    model: text(80)
    serial_number: text(80)
    department: text(80)
    calibration_interval_days: Annotated[int, Field(ge=1, le=3650)]
    last_calibrated_on: date


class EquipmentOut(Out):
    id: int
    asset_tag: str
    name: str
    category: str
    manufacturer: str
    model: str
    serial_number: str
    department: str
    status: EquipmentStatus
    calibration_interval_days: int
    last_calibrated_on: date
    next_calibration_on: date


class EquipmentBrief(Out):
    id: int
    asset_tag: str
    name: str
    department: str


class ServiceIn(BaseModel):
    kind: ServiceKind
    performed_on: date
    notes: text(2000)


class ServiceOut(Out):
    id: int
    kind: ServiceKind
    performed_on: date
    performed_by: UserOut
    notes: str


class AuditOut(Out):
    id: int
    action: str
    detail: str
    at: datetime
    actor: UserOut


class TicketIn(BaseModel):
    equipment_id: int
    title: text(120)
    description: text(4000)
    priority: Priority
    out_of_service: bool = False


class AssignIn(BaseModel):
    technician_id: int


class FixIn(BaseModel):
    resolution: text(4000)


class TicketOut(Out):
    id: int
    title: str
    description: str
    priority: Priority
    status: TicketStatus
    out_of_service: bool
    equipment: EquipmentBrief
    reported_by: UserOut
    assigned_to: UserOut | None
    reported_at: datetime
    assigned_at: datetime | None
    fixed_at: datetime | None
    resolution: str | None


class TicketDetail(TicketOut):
    history: list[AuditOut]


class EquipmentDetail(EquipmentOut):
    services: list[ServiceOut]
    tickets: list[TicketOut]
    history: list[AuditOut]


class DepartmentDowntime(BaseModel):
    department: str
    hours: float


class DashboardOut(BaseModel):
    equipment_total: int
    under_repair: int
    open_tickets: int
    calibration_overdue: int
    calibration_due_soon: int
    mean_repair_hours: float | None
    downtime_hours: float
    downtime_by_department: list[DepartmentDowntime]
    upcoming_calibrations: list[EquipmentOut]
