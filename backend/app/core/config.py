"""Central environment configuration for BriefAura FastAPI backend."""

import os
import secrets


class Settings:
    APP_NAME: str = "BriefAura API"
    APP_ORIGIN: str = os.getenv("APP_ORIGIN", "http://localhost:3000")
    ALLOWED_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv("APP_ORIGIN", "http://localhost:3000").split(",")
        if origin.strip()
    ]
    MONGODB_URI: str = os.getenv("MONGODB_URI", "")
    MONGODB_DB: str = os.getenv("MONGODB_DB", "briefaura")
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    GROQ_MODEL: str = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
    SESSION_SECRET: str = os.getenv("SESSION_SECRET") or secrets.token_urlsafe(32)
    EMAIL_PROVIDER_API_KEY: str = os.getenv("EMAIL_PROVIDER_API_KEY", "")
    SESSION_COOKIE_NAME: str = "briefaura_session"
    SESSION_TTL_SECONDS: int = 60 * 60 * 24 * 7  # 7 days
    COOKIE_SECURE: bool = os.getenv("COOKIE_SECURE", "true").lower() == "true"


settings = Settings()
