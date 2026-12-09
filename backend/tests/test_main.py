
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from main import app
from app.db.base import Base
from app.db.database import get_db
from app.models.user import User
from app.models.role import Role
from app.models.department import Department
from app.core.security import get_password_hash


# Create a separate temporary database for testing
@pytest.fixture
def db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=engine,
    )

    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()

    # Create test roles
    admin_role = Role(name="admin", description="Administrator")
    teacher_role = Role(name="teacher", description="Teacher")

    session.add_all([admin_role, teacher_role])
    session.flush()

    # Create a test department
    department = Department(name="General Administration", code="GEN")
    session.add(department)
    session.flush()

    # Create test accounts
    admin = User(
        full_name="Test Administrator",
        email="admin@test.com",
        password_hash=get_password_hash("AdminTest123!"),
        role_id=admin_role.id,
        department_id=department.id,
    )

    teacher = User(
        full_name="Test Teacher",
        email="teacher@test.com",
        password_hash=get_password_hash("TeacherTest123!"),
        role_id=teacher_role.id,
        department_id=department.id,
    )

    session.add_all([admin, teacher])
    session.commit()

    yield session

    session.close()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


# Replace the real database with the test database
@pytest.fixture
def client(db):
    def override_get_db():
        yield db

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


# Helper function to log in and retrieve a token
def get_token(client, email, password):
    response = client.post(
        "/auth/login",
        json={"email": email, "password": password},
    )
    return response.json()["access_token"]


# TEST 1: Successful login
def test_admin_login(client):
    response = client.post(
        "/auth/login",
        json={
            "email": "admin@test.com",
            "password": "AdminTest123!",
        },
    )

    assert response.status_code == 200
    assert "access_token" in response.json()


# TEST 2: Incorrect password
def test_wrong_password(client):
    response = client.post(
        "/auth/login",
        json={
            "email": "admin@test.com",
            "password": "WrongPassword123!",
        },
    )

    assert response.status_code == 401


# TEST 3: Profile requires authentication
def test_profile_requires_authentication(client):
    response = client.get("/auth/me")

    assert response.status_code == 401


# TEST 4: Authenticated user can view their profile
def test_admin_profile(client):
    token = get_token(
        client,
        "admin@test.com",
        "AdminTest123!",
    )

    response = client.get(
        "/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json()["role"] == "admin"


# TEST 5: Admin can access admin dashboard
def test_admin_dashboard_access(client):
    token = get_token(
        client,
        "admin@test.com",
        "AdminTest123!",
    )

    response = client.get(
        "/admin/dashboard",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200


# TEST 6: Teacher cannot access admin dashboard
def test_teacher_cannot_access_admin_dashboard(client):
    token = get_token(
        client,
        "teacher@test.com",
        "TeacherTest123!",
    )

    response = client.get(
        "/admin/dashboard",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403


# TEST 7: Admin can list users
def test_admin_can_list_users(client):
    token = get_token(
        client,
        "admin@test.com",
        "AdminTest123!",
    )

    response = client.get(
        "/admin/users",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert len(response.json()) == 2


# TEST 8: Admin can create a user
def test_admin_can_create_user(client):
    token = get_token(
        client,
        "admin@test.com",
        "AdminTest123!",
    )

    response = client.post(
        "/admin/users",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "full_name": "New Teacher",
            "email": "newteacher@test.com",
            "password": "NewTeacher123!",
            "role": "teacher",
            "department_id": 1,
        },
    )

    assert response.status_code == 201
    assert response.json()["role"] == "teacher"


# TEST 9: Duplicate email is rejected
def test_duplicate_email(client):
    token = get_token(
        client,
        "admin@test.com",
        "AdminTest123!",
    )

    user_data = {
        "full_name": "Another Teacher",
        "email": "teacher@test.com",
        "password": "AnotherTeacher123!",
        "role": "teacher",
        "department_id": 1,
    }

    response = client.post(
        "/admin/users",
        headers={"Authorization": f"Bearer {token}"},
        json=user_data,
    )

    assert response.status_code == 409
