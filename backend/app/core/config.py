from functools import lru_cache
import os

from dotenv import load_dotenv
from pydantic import BaseModel, Field


load_dotenv()


class Settings(BaseModel):
    """Runtime settings loaded from environment variables."""

    # ── App ──────────────────────────────────────────────────────────────────
    app_name: str = Field(default="Lemitly API")
    app_env: str = Field(default="development")
    debug: bool = Field(default=False)
    api_v1_prefix: str = Field(default="/api/v1")

    # ── Database ──────────────────────────────────────────────────────────────
    database_url: str = Field(
        default="postgresql+asyncpg://lemitly:lemitly@localhost:5432/lemitly"
    )
    database_ssl_mode: str = Field(default="auto")
    database_ssl_ca_file: str = Field(default="")

    # ── CORS ──────────────────────────────────────────────────────────────────
    cors_origins: list[str] = Field(
        default_factory=lambda: [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "capacitor://localhost",
            "http://localhost",
        ]
    )

    # ── Logging ───────────────────────────────────────────────────────────────
    log_level: str = Field(default="INFO")

    # ── JWT ───────────────────────────────────────────────────────────────────
    # HS256 secret (used when no RSA keys are provided)
    jwt_secret_key: str = Field(default="CHANGE_ME_BEFORE_PRODUCTION_USE_A_STRONG_SECRET")
    # RS256 keys (optional — if both are set, RS256 is used instead of HS256)
    jwt_private_key: str = Field(default="")
    jwt_public_key: str = Field(default="")
    jwt_issuer: str = Field(default="lemitly")
    jwt_audience: str = Field(default="lemitly-frontend")
    jwt_algorithm: str = Field(default="HS256")  # derived at runtime

    # ── Token lifetimes ───────────────────────────────────────────────────────
    access_token_expire_minutes: int = Field(default=15)
    refresh_token_expire_days: int = Field(default=30)
    password_reset_token_expire_minutes: int = Field(default=30)

    # ── Cookie ────────────────────────────────────────────────────────────────
    cookie_domain: str = Field(default="")
    cookie_secure: bool = Field(default=False)  # True in production (HTTPS)
    cookie_samesite: str = Field(default="lax")

    # ── Rate limiting ─────────────────────────────────────────────────────────
    redis_url: str = Field(default="")  # empty = in-memory rate limiter
    rate_limit_auth: str = Field(default="20/minute")
    rate_limit_sensitive: str = Field(default="5/minute")  # login, forgot-pw

    # ── Frontend ──────────────────────────────────────────────────────────────
    frontend_url: str = Field(default="http://localhost:3000")

    @classmethod
    def from_env(cls) -> "Settings":
        origins = os.getenv("CORS_ORIGINS")
        jwt_private = os.getenv("JWT_PRIVATE_KEY", "").strip()
        jwt_public = os.getenv("JWT_PUBLIC_KEY", "").strip()
        # Automatically choose RS256 when both keys are provided
        algorithm = "RS256" if (jwt_private and jwt_public) else "HS256"

        return cls(
            app_name=os.getenv("APP_NAME", "Lemitly API"),
            app_env=os.getenv("APP_ENV", "development"),
            debug=os.getenv("DEBUG", "false").lower() == "true",
            api_v1_prefix=os.getenv("API_V1_PREFIX", "/api/v1"),
            database_url=os.getenv(
                "DATABASE_URL",
                "" if os.getenv("APP_ENV", "development") == "production" else "postgresql+asyncpg://lemitly:lemitly@localhost:5432/lemitly",
            ),
            database_ssl_mode=os.getenv("DATABASE_SSL_MODE", "auto").lower(),
            database_ssl_ca_file=os.getenv(
                "DATABASE_SSL_CA_FILE",
                os.getenv("AIVEN_CA_CERT_PATH", ""),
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
                "capacitor://localhost",
                "http://localhost",
            ],
            log_level=os.getenv("LOG_LEVEL", "INFO"),
            jwt_secret_key=os.getenv("JWT_SECRET_KEY", "CHANGE_ME_BEFORE_PRODUCTION_USE_A_STRONG_SECRET"),
            jwt_private_key=jwt_private,
            jwt_public_key=jwt_public,
            jwt_issuer=os.getenv("JWT_ISSUER", "lemitly"),
            jwt_audience=os.getenv("JWT_AUDIENCE", "lemitly-frontend"),
            jwt_algorithm=algorithm,
            access_token_expire_minutes=int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "15")),
            refresh_token_expire_days=int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "30")),
            password_reset_token_expire_minutes=int(
                os.getenv("PASSWORD_RESET_TOKEN_EXPIRE_MINUTES", "30")
            ),
            cookie_domain=os.getenv("COOKIE_DOMAIN", ""),
            cookie_secure=os.getenv("COOKIE_SECURE", "false").lower() == "true",
            cookie_samesite=os.getenv("COOKIE_SAMESITE", "lax"),
            redis_url=os.getenv("REDIS_URL", ""),
            rate_limit_auth=os.getenv("RATE_LIMIT_AUTH", "20/minute"),
            rate_limit_sensitive=os.getenv("RATE_LIMIT_SENSITIVE", "5/minute"),
            frontend_url=os.getenv("FRONTEND_URL", "http://localhost:3000"),
        )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings.from_env()
