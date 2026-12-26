from datetime import date, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import joinedload

from ..db import DB
from ..models import AuditEvent, Equipment, EquipmentStatus, ServiceKind, ServiceRecord, Ticket
from ..schemas import EquipmentDetail, EquipmentIn, EquipmentOut, ServiceIn, ServiceOut
from ..security import AdminUser, CurrentUser, Engineer

router = APIRouter(prefix="/equipment", tags=["equipment"])


def get_locked(db: DB, equipment_id: int) -> Equipment:
    """Lock the row so concurrent changes to one device are applied one after another."""
    item = db.scalar(select(Equipment).where(Equipment.id == equipment_id).with_for_update())
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Equipment not found")
    return item


@router.get("", response_model=list[EquipmentOut])
def list_equipment(
    _: CurrentUser,
    db: DB,
    q: Annotated[str, Query(max_length=100)] = "",
    status: EquipmentStatus | None = None,
    calibration: Literal["overdue", "due_soon"] | None = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    query = select(Equipment)
    if term := q.strip():
        columns = (Equipment.asset_tag, Equipment.name, Equipment.department)
        query = query.where(or_(*(c.icontains(term, autoescape=True) for c in columns)))
    if status:
        query = query.where(Equipment.status == status)
    if calibration:
        today = date.today()
        query = query.where(Equipment.status != EquipmentStatus.retired)
        if calibration == "overdue":
            query = query.where(Equipment.next_calibration_on < today)
        else:
            soon = today + timedelta(days=30)
            query = query.where(Equipment.next_calibration_on.between(today, soon))
    return db.scalars(query.order_by(Equipment.asset_tag).limit(limit).offset(offset))


@router.post("", response_model=EquipmentOut, status_code=status.HTTP_201_CREATED)
def create_equipment(body: EquipmentIn, user: AdminUser, db: DB):
    if body.last_calibrated_on > date.today():
        raise HTTPException(422, "Last calibration cannot be in the future")
    interval = timedelta(days=body.calibration_interval_days)
    item = Equipment(
        **body.model_dump(),
        status=EquipmentStatus.operational,
        next_calibration_on=body.last_calibrated_on + interval,
    )
    db.add(item)
    try:
        db.flush()
    except IntegrityError:
        raise HTTPException(status.HTTP_409_CONFLICT, "Asset tag already exists") from None
    db.add(
        AuditEvent(
            equipment_id=item.id, actor_id=user.id, action="registered", detail=item.asset_tag
        )
    )
    db.commit()
    return item


@router.get("/{equipment_id}", response_model=EquipmentDetail)
def get_equipment(equipment_id: int, _: CurrentUser, db: DB):
    item = db.get(Equipment, equipment_id)
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Equipment not found")
    services = db.scalars(
        select(ServiceRecord)
        .where(ServiceRecord.equipment_id == equipment_id)
        .options(joinedload(ServiceRecord.performed_by))
        .order_by(ServiceRecord.performed_on.desc(), ServiceRecord.id.desc())
    )
    tickets = db.scalars(
        select(Ticket)
        .where(Ticket.equipment_id == equipment_id)
        .options(
            joinedload(Ticket.equipment),
            joinedload(Ticket.reported_by),
            joinedload(Ticket.assigned_to),
        )
        .order_by(Ticket.reported_at.desc())
    )
    history = db.scalars(
        select(AuditEvent)
        .where(AuditEvent.equipment_id == equipment_id)
        .options(joinedload(AuditEvent.actor))
        .order_by(AuditEvent.id.desc())
    )
    return {
        **EquipmentOut.model_validate(item).model_dump(),
        "services": list(services),
        "tickets": list(tickets),
        "history": list(history),
    }


@router.post("/{equipment_id}/retire", response_model=EquipmentOut)
def retire(equipment_id: int, user: AdminUser, db: DB):
    item = get_locked(db, equipment_id)
    if item.status == EquipmentStatus.retired:
        raise HTTPException(status.HTTP_409_CONFLICT, "Equipment is already retired")
    open_ticket = db.scalar(
        select(Ticket.id).where(Ticket.equipment_id == item.id, Ticket.fixed_at.is_(None)).limit(1)
    )
    if open_ticket:
        raise HTTPException(status.HTTP_409_CONFLICT, "Close the open tickets first")
    item.status = EquipmentStatus.retired
    db.add(
        AuditEvent(
            equipment_id=item.id, actor_id=user.id, action="retired", detail="Removed from use"
        )
    )
    db.commit()
    return item


@router.post(
    "/{equipment_id}/services", response_model=ServiceOut, status_code=status.HTTP_201_CREATED
)
def record_service(equipment_id: int, body: ServiceIn, user: Engineer, db: DB):
    if body.performed_on > date.today():
        raise HTTPException(422, "Service date cannot be in the future")
    item = get_locked(db, equipment_id)
    if item.status == EquipmentStatus.retired:
        raise HTTPException(status.HTTP_409_CONFLICT, "Equipment is retired")
    record = ServiceRecord(**body.model_dump(), equipment_id=item.id, performed_by=user)
    db.add(record)
    # Entering an old calibration late must not move the schedule backwards.
    if body.kind == ServiceKind.calibration and body.performed_on >= item.last_calibrated_on:
        item.last_calibrated_on = body.performed_on
        item.next_calibration_on = body.performed_on + timedelta(
            days=item.calibration_interval_days
        )
    db.add(
        AuditEvent(
            equipment_id=item.id,
            actor_id=user.id,
            action="serviced",
            detail=f"{body.kind} on {body.performed_on}",
        )
    )
    db.commit()
    return record
