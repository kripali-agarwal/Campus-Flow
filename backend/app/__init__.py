
from app.db.database import engine, SessionLocal
from app.db.base import Base

from app.models.user import User
from app.models.role import Role
from app.models.department import Department
from app.models.requests.request import Request
from app.models.requests.approval import RequestApproval
from app.models.requests.audit_event import RequestAuditEvent

from app.core.security import get_password_hash


def init_db():
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()

    try:
        # Create roles if they do not exist.
        role_names = [
            "admin",
            "principal",
            "teacher",
            "stores",
            "student",
        ]

        roles = {}

        for role_name in role_names:
            role = db.query(Role).filter(Role.name == role_name).first()

            if not role:
                role = Role(name=role_name)
                db.add(role)
                db.flush()

            roles[role_name] = role

        # Create the default department if needed.
        department = (
            db.query(Department)
            .filter(Department.name == "General Administration")
            .first()
        )

        if not department:
            department = Department(
                name="General Administration",
                code="GEN",
            )
            db.add(department)
            db.flush()

        # Create the default admin if one does not exist.
        admin = (
            db.query(User)
            .filter(User.email == "admin@campusflow.com")
            .first()
        )

        if not admin:
            admin = User(
                full_name="System Administrator",
                email="admin@campusflow.com",
                password_hash=get_password_hash("ChangeMe123!"),
                role_id=roles["admin"].id,
                department_id=department.id,
                is_active=True,
            )
            db.add(admin)

        db.commit()

        print("Database initialized successfully.")
        print("Default admin: admin@campusflow.com")
        print("Default password: ChangeMe123!")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    init_db()
