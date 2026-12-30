"""Central environment configuration for BriefAura FastAPI backend."""

import os
import secrets


def _resolve_origins() -> list[str]:
    origins: list[str] = []
    raw_origin = os.getenv("APP_ORIGIN", "").strip()
    if raw_origin:
        for item in raw_origin.split(","):
            cleaned = item.strip().rstrip("/")
            if cleaned and cleaned != "*":
                origins.append(cleaned)
    vercel_url = os.getenv("VERCEL_URL", "").strip()
    if vercel_url:
        candidate = vercel_url if vercel_url.startswith("http") else f"https://{vercel_url}"
        if candidate not in origins:
            origins.append(candidate.rstrip("/"))
    if not origins and not os.getenv("VERCEL"):
        origins.append("http://localhost:3000")
    return origins


def _clean_env(name: str, default: str = "") -> str:
    val = os.getenv(name, default).strip()
    if len(val) >= 2 and val[0] == val[-1] and val[0] in {"'", '"'}:
        val = val[1:-1].strip()
    return val


class Settings:
    APP_NAME: str = "BriefAura API"
    IS_PROD: bool = bool(os.getenv("VERCEL") or os.getenv("ENVIRONMENT", "").lower() == "production")
    APP_ORIGIN: str = os.getenv("APP_ORIGIN", "").strip().rstrip("/")
    ALLOWED_ORIGINS: list[str] = _resolve_origins()
    MONGODB_URI: str = os.getenv("MONGODB_URI", "")
    MONGODB_DB: str = os.getenv("MONGODB_DB", "briefaura")
    GROQ_API_KEY: str = _clean_env("GROQ_API_KEY", "")
    GROQ_MODEL: str = _clean_env("GROQ_MODEL", "openai/gpt-oss-120b") or "openai/gpt-oss-120b"
    GROQ_TIMEOUT_SECONDS: float = float(os.getenv("GROQ_TIMEOUT_SECONDS", "45"))
    SESSION_SECRET: str = os.getenv("SESSION_SECRET") or secrets.token_urlsafe(32)
    EMAIL_PROVIDER_API_KEY: str = os.getenv("EMAIL_PROVIDER_API_KEY", "")
    SESSION_COOKIE_NAME: str = "briefaura_session"
    SESSION_TTL_SECONDS: int = 60 * 60 * 24 * 7  # 7 days
    COOKIE_SECURE: bool = os.getenv("COOKIE_SECURE", "true").lower() == "true"


settings = Settings()
