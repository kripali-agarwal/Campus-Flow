
from pydantic import BaseModel, EmailStr, ConfigDict, Field, AliasPath


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    is_active: bool
    role: str = Field(validation_alias=AliasPath("role", "name"))
    department_id: int | None = None

    model_config = ConfigDict(from_attributes=True)