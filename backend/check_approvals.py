from app.db.database import SessionLocal
from app.models.requests.request import Request
from app.models.requests.approval import RequestApproval
from app.models.user import User

db = SessionLocal()

try:
    requests = db.query(Request).order_by(Request.id.desc()).all()

    for request in requests:
        print("\n" + "=" * 60)
        print("REQUEST:", request.request_number)
        print("ID:", request.id)
        print("TITLE:", request.title)
        print("STATUS:", request.status)

        steps = (
            db.query(RequestApproval)
            .filter(RequestApproval.request_id == request.id)
            .order_by(RequestApproval.step_order)
            .all()
        )

        if not steps:
            print("NO APPROVAL STEPS FOUND")

        for step in steps:
            user = db.query(User).filter(
                User.id == step.approver_id
            ).first()

            print(
                f"Step {step.step_order} | "
                f"Approver: {user.full_name if user else 'Unassigned'} | "
                f"Approver ID: {step.approver_id} | "
                f"Role: {step.approver_role} | "
                f"Status: {step.status}"
            )

finally:
    db.close()