
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.db.base import Base


class Request(Base):
    __tablename__ = "requests"

    id = Column(Integer, primary_key=True, index=True)

    # Unique identifier displayed to users
    request_number = Column(String(30), unique=True, index=True, nullable=False)

    # Request information
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(50), nullable=False)

    # Current request status
    status = Column(String(30), default="draft", nullable=False)

    # Person who created the request
    requester_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )
    submitted_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    requester = relationship("User")
    approval_steps = relationship(
        "RequestApproval",
        back_populates="request",
        cascade="all, delete-orphan",
        order_by="RequestApproval.step_order"
    )
