
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class RequestCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=5)
    category: str = Field(min_length=2, max_length=50)


class RequestResponse(BaseModel):
    id: int
    request_number: str
    title: str
    description: str
    category: str
    status: str
    requester_id: int
    created_at: datetime | None = None
    updated_at: datetime | None = None
    submitted_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class RequestStatusUpdate(BaseModel):
    status: str = Field(min_length=2, max_length=30)
    comments: str | None = None


class ApprovalStepCreate(BaseModel):
    approver_id: int = Field(gt=0)


class ApprovalDecision(BaseModel):
    decision: str = Field(pattern="^(approved|rejected)$")
    comments: str | None = None


class ApprovalResponse(BaseModel):
    id: int
    request_id: int
    step_order: int
    approver_role: str | None = None
    approver_id: int | None = None
    status: str
    comments: str | None = None
    created_at: datetime | None = None
    acted_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)
