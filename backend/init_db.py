
from app.db.database import Base, engine, SessionLocal
from app.models import User, Role, Department, Request, RequestApproval
from app.core.security import get_password_hash


# Create all database tables
Base.metadata.create_all(bind=engine)


def initialise_database():
    db = SessionLocal()

    try:
        # Create default roles
        roles = [
            ("admin", "System administrator"),
            ("principal", "Principal or headmistress"),
            ("teacher", "Teaching staff"),
            ("stores", "Stores department"),
            ("student", "Student"),
        ]

        for name, description in roles:
            existing_role = db.query(Role).filter(
                Role.name == name
            ).first()

            if not existing_role:
                db.add(Role(name=name, description=description))

        db.commit()

        # Create a default department
        department = db.query(Department).filter(
            Department.code == "GEN"
        ).first()

        if not department:
            department = Department(
                name="General Administration",
                code="GEN"
            )
            db.add(department)
            db.commit()

        # Create a development administrator account
        admin_email = "admin@campusflow.com"

        admin = db.query(User).filter(
            User.email == "admin@campusflow.com"
        ).first()

        old_admin = db.query(User).filter(
            User.email == "admin@campusflow.local"
        ).first()

        if old_admin:
            if admin:
                db.delete(old_admin)
                db.commit()
                print("Removed outdated development admin account.")
            else:
                old_admin.email = admin_email
                db.commit()
                print("Updated administrator email.")

        if old_admin:
            old_admin.email = admin_email
            db.commit()
            print("Updated administrator email.")

        admin = db.query(User).filter(
            User.email == admin_email
        ).first()

        if not admin:
            admin_role = db.query(Role).filter(
                Role.name == "admin"
            ).first()

            admin = User(
                full_name="CampusFlow Administrator",
                email=admin_email,
                password_hash=get_password_hash("ChangeMe123!"),
                role_id=admin_role.id,
                department_id=department.id,
            )

            db.add(admin)
            db.commit()

            print("Development administrator created.")
        else:
            print("Development administrator already exists.")

        print("Database initialisation complete.")

    finally:
        db.close()


if __name__ == "__main__":
    initialise_database()
