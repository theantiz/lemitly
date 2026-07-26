from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.schemas.common import ORMModel
from app.schemas.tracker import TrackerRead


class AccountCreate(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "email": "jay@gmail.com",
                "nickname": None,
            }
        }
    )

    email: EmailStr
    nickname: str | None = Field(default=None, max_length=120)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.lower()


class AccountRead(ORMModel):
    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "example": {
                "id": "2f4a61bc-16a7-4a69-b52a-2a8ffbd9019b",
                "email": "jay@gmail.com",
                "nickname": None,
                "created_at": "2026-07-27T10:00:00Z",
                "updated_at": "2026-07-27T10:00:00Z",
                "trackers": [],
            }
        },
    )

    id: UUID
    email: str
    nickname: str | None
    created_at: datetime
    updated_at: datetime
    trackers: list[TrackerRead]
