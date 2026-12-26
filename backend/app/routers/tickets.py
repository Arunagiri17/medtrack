from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from ..db import DB
from ..models import (
    AuditEvent,
    EquipmentStatus,
    Role,
    ServiceKind,
    ServiceRecord,
    Ticket,
    TicketStatus,
    User,
    now,
)
from ..schemas import AssignIn, FixIn, TicketDetail, TicketIn, TicketOut
from ..security import CurrentUser, Engineer
from .equipment import get_locked

router = APIRouter(prefix="/tickets", tags=["tickets"])

RELATED = (
    joinedload(Ticket.equipment),
    joinedload(Ticket.reported_by),
    joinedload(Ticket.assigned_to),
)


def load_for_change(db: DB, ticket_id: int) -> Ticket:
    """Lock the device first, then read the ticket, so every writer uses the same order."""
    equipment_id = db.scalar(select(Ticket.equipment_id).where(Ticket.id == ticket_id))
    if equipment_id is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ticket not found")
    get_locked(db, equipment_id)
    return db.scalars(select(Ticket).where(Ticket.id == ticket_id).options(*RELATED)).one()


def audit(ticket: Ticket, user: User, action: str, detail: str) -> AuditEvent:
    return AuditEvent(
        equipment_id=ticket.equipment_id,
        ticket_id=ticket.id,
        actor_id=user.id,
        action=action,
        detail=detail,
    )


@router.get("", response_model=list[TicketOut])
def list_tickets(
    user: CurrentUser,
    db: DB,
    status: TicketStatus | None = None,
    mine: bool = False,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    query = select(Ticket).options(*RELATED)
    if status:
        query = query.where(Ticket.status == status)
    if mine:
        column = Ticket.reported_by_id if user.role == Role.staff else Ticket.assigned_to_id
        query = query.where(column == user.id)
    query = query.order_by(Ticket.reported_at.desc(), Ticket.id.desc())
    return db.scalars(query.limit(limit).offset(offset))


@router.post("", response_model=TicketOut, status_code=status.HTTP_201_CREATED)
def report(body: TicketIn, user: CurrentUser, db: DB):
    item = get_locked(db, body.equipment_id)
    if item.status == EquipmentStatus.retired:
        raise HTTPException(status.HTTP_409_CONFLICT, "Equipment is retired")
    ticket = Ticket(
        **body.model_dump(exclude={"equipment_id"}),
        equipment=item,
        reported_by=user,
        assigned_to=None,
        status=TicketStatus.reported,
    )
    db.add(ticket)
    if body.out_of_service:
        item.status = EquipmentStatus.under_repair
    db.flush()
    db.add(audit(ticket, user, "reported", ticket.title))
    db.commit()
    return ticket


@router.get("/{ticket_id}", response_model=TicketDetail)
def get_ticket(ticket_id: int, _: CurrentUser, db: DB):
    ticket = db.scalar(select(Ticket).where(Ticket.id == ticket_id).options(*RELATED))
    if ticket is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ticket not found")
    history = db.scalars(
        select(AuditEvent)
        .where(AuditEvent.ticket_id == ticket_id)
        .options(joinedload(AuditEvent.actor))
        .order_by(AuditEvent.id.desc())
    )
    return {**TicketOut.model_validate(ticket).model_dump(), "history": list(history)}


@router.post("/{ticket_id}/assign", response_model=TicketOut)
def assign(ticket_id: int, body: AssignIn, user: Engineer, db: DB):
    ticket = load_for_change(db, ticket_id)
    if ticket.status == TicketStatus.fixed:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ticket is already fixed")
    if user.role == Role.technician:
        if body.technician_id != user.id:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN, "Technicians can only take tickets themselves"
            )
        if ticket.assigned_to_id not in (None, user.id):
            raise HTTPException(status.HTTP_409_CONFLICT, "Ticket is already taken")
    technician = db.get(User, body.technician_id)
    if technician is None or technician.role != Role.technician:
        raise HTTPException(422, "Choose a technician")
    ticket.assigned_to = technician
    ticket.assigned_at = now()
    ticket.status = TicketStatus.assigned
    db.add(audit(ticket, user, "assigned", f"Assigned to {technician.name}"))
    db.commit()
    return ticket


@router.post("/{ticket_id}/fix", response_model=TicketOut)
def fix(ticket_id: int, body: FixIn, user: Engineer, db: DB):
    ticket = load_for_change(db, ticket_id)
    if ticket.status != TicketStatus.assigned:
        raise HTTPException(status.HTTP_409_CONFLICT, "Only assigned tickets can be fixed")
    if user.role == Role.technician and ticket.assigned_to_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This ticket is assigned to someone else")
    ticket.status = TicketStatus.fixed
    ticket.fixed_at = now()
    ticket.resolution = body.resolution
    db.add(
        ServiceRecord(
            equipment_id=ticket.equipment_id,
            kind=ServiceKind.repair,
            performed_on=ticket.fixed_at.date(),
            performed_by_id=ticket.assigned_to_id,
            notes=body.resolution,
        )
    )
    db.add(audit(ticket, user, "fixed", body.resolution))
    still_down = db.scalar(
        select(Ticket.id)
        .where(
            Ticket.equipment_id == ticket.equipment_id,
            Ticket.id != ticket.id,
            Ticket.out_of_service,
            Ticket.fixed_at.is_(None),
        )
        .limit(1)
    )
    if ticket.equipment.status == EquipmentStatus.under_repair and still_down is None:
        ticket.equipment.status = EquipmentStatus.operational
    db.commit()
    return ticket
