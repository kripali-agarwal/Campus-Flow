from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import require_roles
from app.core.security import get_password_hash
from app.db.database import get_db
from app.models.user import User
from app.models.role import Role
from app.schemas.user import UserCreate
from app.schemas.auth import UserResponse


router = APIRouter(
    prefix="/admin",
    tags=["Administration"]
)


@router.get("/dashboard")
def admin_dashboard(
    current_user: User = Depends(require_roles("admin"))
):
    return {
        "message": "Welcome to the CampusFlow Admin Dashboard",
        "admin_name": current_user.full_name,
        "role": current_user.role.name,
    }


@router.post(
    "/users",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED
)
def create_user(
    user_data: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin"))
):
    # Check whether the email is already registered
    existing_user = db.query(User).filter(
        User.email == user_data.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists",
        )

    # Check whether the requested role exists
    role = db.query(Role).filter(
        Role.name == user_data.role.lower()
    ).first()

    if not role:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid role",
        )

    # Validate the department if one was supplied
    if user_data.department_id is not None:
        from app.models.department import Department

        department = db.query(Department).filter(
            Department.id == user_data.department_id
        ).first()

        if not department:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Department not found",
            )

    # Create the new user
    new_user = User(
        full_name=user_data.full_name,
        email=user_data.email,
        password_hash=get_password_hash(user_data.password),
        role_id=role.id,
        department_id=user_data.department_id,
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user

@router.get("/users", response_model=List[UserResponse])
def get_all_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin"))
):
    users = db.query(User).order_by(User.id).all()

    return users