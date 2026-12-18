
from datetime import datetime, timezone
from uuid import uuid4
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.core.dependencies import get_current_user

from app.models.user import User
from app.models.requests.request import Request
from app.models.requests.approval import RequestApproval
from app.models.requests.audit_event import RequestAuditEvent

from app.schemas.requests.request import (
    RequestCreate,
    RequestResponse,
    ApprovalStepCreate,
    ApprovalDecision,
    ApprovalResponse,
)

router = APIRouter(prefix="/requests", tags=["Requests"])


# HELPERS

def generate_request_number():
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    unique_part = uuid4().hex[:8].upper()
    return f"CF-{date_part}-{unique_part}"


def require_admin(user: User):
    if user.role.name != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators can perform this action",
        )


def get_request_or_404(request_id: int, db: Session):
    request = db.query(Request).filter(Request.id == request_id).first()

    if request is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Request not found",
        )

    return request


def record_audit_event(
    db: Session,
    request_id: int,
    actor_id: int | None,
    action: str,
    details: str | None = None,
):
    event = RequestAuditEvent(
        request_id=request_id,
        actor_id=actor_id,
        action=action,
        details=details,
    )
    db.add(event)


def can_view_request(request: Request, user: User, db: Session):
    if user.role.name == "admin":
        return True

    if request.requester_id == user.id:
        return True

    assigned = (
        db.query(RequestApproval)
        .filter(
            RequestApproval.request_id == request.id,
            RequestApproval.approver_id == user.id,
        )
        .first()
    )

    return assigned is not None


# REQUEST SUBMISSION

@router.post(
    "/",
    response_model=RequestResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_request(
    request_data: RequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    new_request = Request(
        request_number=generate_request_number(),
        title=request_data.title,
        description=request_data.description,
        category=request_data.category,
        status="submitted",
        requester_id=current_user.id,
        submitted_at=datetime.now(timezone.utc),
    )

    try:
        db.add(new_request)
        db.flush()

        record_audit_event(
            db,
            new_request.id,
            current_user.id,
            "request_submitted",
            "Request submitted successfully.",
        )

        db.commit()
        db.refresh(new_request)

    except Exception:
        db.rollback()
        raise

    return new_request


# REQUEST LISTS

@router.get("/mine", response_model=List[RequestResponse])
def get_my_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Request)
        .filter(Request.requester_id == current_user.id)
        .order_by(Request.created_at.desc())
        .all()
    )


@router.get("/", response_model=List[RequestResponse])
def get_all_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)

    return (
        db.query(Request)
        .order_by(Request.created_at.desc())
        .all()
    )


# APPROVER'S PENDING REQUESTS
# Keep this before /{request_id}.

@router.get("/my-approvals")
def get_my_approvals(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    assigned_steps = (
        db.query(RequestApproval)
        .filter(
            RequestApproval.approver_id == current_user.id,
            RequestApproval.status == "pending",
        )
        .order_by(RequestApproval.created_at.desc())
        .all()
    )

    results = []

    for step in assigned_steps:
        request = (
            db.query(Request)
            .filter(Request.id == step.request_id)
            .first()
        )

        if request is None or request.status != "pending_approval":
            continue

        earlier_unapproved = (
            db.query(RequestApproval)
            .filter(
                RequestApproval.request_id == request.id,
                RequestApproval.step_order < step.step_order,
                RequestApproval.status != "approved",
            )
            .first()
        )

        if earlier_unapproved is not None:
            continue

        results.append({
            "approval_id": step.id,
            "request_id": request.id,
            "request_number": request.request_number,
            "title": request.title,
            "description": request.description,
            "category": request.category,
            "request_status": request.status,
            "step_order": step.step_order,
            "comments": step.comments,
        })

    return results


# VIEW A SINGLE REQUEST

@router.get("/{request_id}", response_model=RequestResponse)
def get_request(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    request = get_request_or_404(request_id, db)

    if not can_view_request(request, current_user, db):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view this request",
        )

    return request


# REQUEST WITHDRAWAL

@router.post("/{request_id}/cancel", response_model=RequestResponse)
def cancel_request(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    request = get_request_or_404(request_id, db)

    if request.requester_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the requester can withdraw this request",
        )

    if request.status != "submitted":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This request can no longer be withdrawn.",
        )

    try:
        request.status = "cancelled"

        record_audit_event(
            db,
            request.id,
            current_user.id,
            "request_withdrawn",
            "Requester withdrew the request.",
        )

        db.commit()
        db.refresh(request)

    except Exception:
        db.rollback()
        raise

    return request


# APPROVAL ASSIGNMENT

@router.post(
    "/{request_id}/approvals",
    response_model=List[ApprovalResponse],
    status_code=status.HTTP_201_CREATED,
)
def assign_approval_steps(
    request_id: int,
    approval_steps: List[ApprovalStepCreate],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_admin(current_user)

    request = get_request_or_404(request_id, db)

    if request.status != "submitted":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Approval steps can only be assigned to submitted requests",
        )

    if not approval_steps:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one approver must be assigned",
        )

    approver_ids = [step.approver_id for step in approval_steps]

    if len(set(approver_ids)) != len(approver_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The same approver cannot be assigned more than once",
        )

    if request.requester_id in approver_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The requester cannot approve their own request",
        )

    created_steps = []

    try:
        for position, step in enumerate(approval_steps, start=1):
            approver = (
                db.query(User)
                .filter(User.id == step.approver_id)
                .first()
            )

            if approver is None or not approver.is_active:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Approver ID {step.approver_id} does not exist or is inactive",
                )

            if approver.role.name == "student":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Student accounts cannot be assigned as approvers",
                )

            approval = RequestApproval(
                request_id=request.id,
                step_order=position,
                approver_role=approver.role.name,
                approver_id=approver.id,
                status="pending",
            )

            db.add(approval)
            created_steps.append(approval)

            record_audit_event(
                db,
                request.id,
                current_user.id,
                "approver_assigned",
                f"Step {position} assigned to {approver.full_name} (ID: {approver.id}).",
            )

        request.status = "pending_approval"

        db.commit()

    except Exception:
        db.rollback()
        raise

    for step in created_steps:
        db.refresh(step)

    return created_steps


# APPROVAL DECISIONS

@router.post(
    "/{request_id}/approvals/decision",
    response_model=ApprovalResponse,
)
def submit_approval_decision(
    request_id: int,
    decision_data: ApprovalDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    request = get_request_or_404(request_id, db)

    if current_user.role.name == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Student accounts cannot approve requests",
        )

    if request.status != "pending_approval":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This request is not awaiting approval",
        )

    steps = (
        db.query(RequestApproval)
        .filter(RequestApproval.request_id == request.id)
        .order_by(RequestApproval.step_order)
        .all()
    )

    if not steps:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No approval workflow has been assigned",
        )

    next_step = next(
        (step for step in steps if step.status == "pending"),
        None,
    )

    if next_step is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="There are no pending approval steps",
        )

    if next_step.approver_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="It is not your turn to approve this request",
        )

    now = datetime.now(timezone.utc)

    try:
        # Only one request can successfully process this pending step.
        result = db.execute(
            update(RequestApproval)
            .where(
                RequestApproval.id == next_step.id,
                RequestApproval.approver_id == current_user.id,
                RequestApproval.status == "pending",
            )
            .values(
                status=decision_data.decision,
                comments=decision_data.comments,
                acted_at=now,
            )
            .execution_options(synchronize_session=False)
        )

        if result.rowcount != 1:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This approval has already been processed",
            )

        # Synchronise the in-memory object with the database update.
        next_step.status = decision_data.decision
        next_step.comments = decision_data.comments
        next_step.acted_at = now

        record_audit_event(
            db,
            request.id,
            current_user.id,
            f"approval_{decision_data.decision}",
            f"Step {next_step.step_order}: {decision_data.decision}. "
            f"Comments: {decision_data.comments or 'None'}",
        )

        if decision_data.decision == "rejected":
            request.status = "rejected"

            for step in steps:
                if step.step_order > next_step.step_order:
                    step.status = "cancelled"

        else:
            all_approved = all(
                step.status == "approved" for step in steps
            )

            if all_approved:
                request.status = "approved"

        db.commit()
        db.refresh(next_step)

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise

    return next_step


# APPROVAL HISTORY

@router.get(
    "/{request_id}/approvals",
    response_model=List[ApprovalResponse],
)
def get_approval_history(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    request = get_request_or_404(request_id, db)

    if not can_view_request(request, current_user, db):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view this approval history",
        )

    return (
        db.query(RequestApproval)
        .filter(RequestApproval.request_id == request.id)
        .order_by(RequestApproval.step_order)
        .all()
    )


# AUDIT HISTORY

@router.get("/{request_id}/audit")
def get_request_audit_history(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    request = get_request_or_404(request_id, db)

    if not can_view_request(request, current_user, db):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view this audit history",
        )

    events = (
        db.query(RequestAuditEvent)
        .filter(RequestAuditEvent.request_id == request.id)
        .order_by(RequestAuditEvent.created_at.asc())
        .all()
    )

    return [
        {
            "id": event.id,
            "request_id": event.request_id,
            "actor_id": event.actor_id,
            "action": event.action,
            "details": event.details,
            "created_at": event.created_at,
        }
        for event in events
    ]
