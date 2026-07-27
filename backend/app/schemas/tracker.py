from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, field_validator

from app.schemas.common import ORMModel
from app.schemas.provider import ProviderSummary
from app.utils.datetime import ensure_aware_utc


class TrackerCooldownInput(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "last_limit_hit_at": "2026-07-27T10:00:00Z",
            }
        }
    )

    last_limit_hit_at: datetime

    @field_validator("last_limit_hit_at")
    @classmethod
    def validate_timezone(cls, value: datetime) -> datetime:
        return ensure_aware_utc(value)


class TrackerRead(ORMModel):
    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "example": {
                "id": "75c8e8d4-857e-48aa-b57d-d29d1bd0a268",
                "status": "COOLDOWN",
                "last_limit_hit_at": "2026-07-27T10:00:00Z",
                "restore_at": "2026-08-26T10:00:00Z",
                "remaining_seconds": 2592000,
                "progress_percentage": 0,
                "provider": {
                    "id": "0f9a2c53-908e-40b6-9e3d-2990f359fb02",
                    "name": "OpenAI Codex Free tier",
                    "slug": "codex",
                    "cooldown_days": 30,
                    "logo": "",
                    "brand_color": "#3B82F6",
                },
            }
        },
    )

    id: UUID
    provider: ProviderSummary
    status: str
    last_limit_hit_at: datetime | None
    restore_at: datetime | None
    remaining_seconds: int
    progress_percentage: float
