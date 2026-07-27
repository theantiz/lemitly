from datetime import datetime
from uuid import UUID

from pydantic import ConfigDict, Field

from app.schemas.common import ORMModel


class ProviderBase(ORMModel):
    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "example": {
                "id": "0f9a2c53-908e-40b6-9e3d-2990f359fb02",
                "name": "OpenAI Codex Free tier",
                "slug": "codex",
                "cooldown_days": 30,
                "logo": "",
                "brand_color": "#3B82F6",
            }
        },
    )

    id: UUID
    name: str
    slug: str
    cooldown_days: int = Field(ge=1)
    logo: str
    brand_color: str


class ProviderRead(ProviderBase):
    website: str | None = None
    created_at: datetime
    updated_at: datetime


class ProviderSummary(ProviderBase):
    pass
