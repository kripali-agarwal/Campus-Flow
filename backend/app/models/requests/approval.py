
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    ForeignKey,
    UniqueConstraint
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.db.base import Base


class RequestApproval(Base):
    __tablename__ = "request_approvals"

    id = Column(Integer, primary_key=True, index=True)

    request_id = Column(
        Integer,
        ForeignKey("requests.id"),
        nullable=False
    )

    # Position in the approval sequence
    step_order = Column(Integer, nullable=False)

    # Flexible assignment: by role or individual user
    approver_role = Column(String(50), nullable=True)
    approver_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=True
    )

    # Approval decision
    status = Column(String(30), default="pending", nullable=False)

    comments = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    acted_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    request = relationship("Request", back_populates="approval_steps")
    approver = relationship("User", foreign_keys=[approver_id])

    __table_args__ = (
        UniqueConstraint(
            "request_id",
            "step_order",
            name="uq_request_approval_step"
        ),
    )
