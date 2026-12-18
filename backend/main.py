
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.db.database import Base, engine
from app.models import User, Role, Department

from app.api.routes.auth import router as auth_router
from app.api.routes.admin import router as admin_router

from app.api.routes.requests import router as requests_router

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="CampusFlow API",
    description="Backend API for the CampusFlow Indent Management System",
    version="1.0.0",
)

app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(requests_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "message": "Welcome to CampusFlow API",
        "status": "running",
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "application": "CampusFlow",
        "database": "connected",
    }
