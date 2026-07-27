from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from pydantic_core import PydanticCustomError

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
    provider_slugs: list[str] | None = Field(default=None, min_length=1)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.lower()

    @field_validator("provider_slugs")
    @classmethod
    def normalize_provider_slugs(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        return _normalize_provider_slugs(value)


class AccountUpdate(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "provider_slugs": ["codex", "cursor"],
            }
        }
    )

    provider_slugs: list[str] = Field(min_length=1)

    @field_validator("provider_slugs")
    @classmethod
    def normalize_provider_slugs(cls, value: list[str]) -> list[str]:
        return _normalize_provider_slugs(value)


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


def _normalize_provider_slugs(value: list[str]) -> list[str]:
    slugs: list[str] = []
    seen: set[str] = set()
    for raw_slug in value:
        slug = raw_slug.strip().lower()
        if not slug or slug in seen:
            continue
        seen.add(slug)
        slugs.append(slug)
    if not slugs:
        raise PydanticCustomError(
            "empty_provider_slugs",
            "Choose at least one connector.",
        )
    return slugs
