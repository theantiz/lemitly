from functools import lru_cache
import os

from dotenv import load_dotenv
from pydantic import BaseModel, Field


load_dotenv()


class Settings(BaseModel):
    """Runtime settings loaded from environment variables."""

    app_name: str = Field(default="Lemitly API")
    app_env: str = Field(default="development")
    debug: bool = Field(default=False)
    api_v1_prefix: str = Field(default="/api/v1")
    database_url: str = Field(
        default="postgresql+asyncpg://lemitly:lemitly@localhost:5432/lemitly"
    )
    cors_origins: list[str] = Field(
        default_factory=lambda: [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ]
    )
    log_level: str = Field(default="INFO")

    @classmethod
    def from_env(cls) -> "Settings":
        origins = os.getenv("CORS_ORIGINS")
        return cls(
            app_name=os.getenv("APP_NAME", "Lemitly API"),
            app_env=os.getenv("APP_ENV", "development"),
            debug=os.getenv("DEBUG", "false").lower() == "true",
            api_v1_prefix=os.getenv("API_V1_PREFIX", "/api/v1"),
            database_url=os.getenv(
                "DATABASE_URL",
                "postgresql+asyncpg://lemitly:lemitly@localhost:5432/lemitly",
            ),
            cors_origins=[
                origin.strip()
                for origin in origins.split(",")
                if origin.strip()
            ]
            if origins
            else [
                "http://localhost:3000",
                "http://127.0.0.1:3000",
            ],
            log_level=os.getenv("LOG_LEVEL", "INFO"),
        )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings.from_env()
