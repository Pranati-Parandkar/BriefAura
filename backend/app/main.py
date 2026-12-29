"""BriefAura FastAPI entrypoint deployable on Vercel Python runtime."""

import os
import sys
import time
from collections import defaultdict
from urllib.parse import urlparse

# Ensure backend/ is on sys.path when invoked from repo root by @vercel/python
_BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.core.config import settings
from app.database.mongo import ensure_indexes
from app.api import auth, projects, workflow, blueprint

app = FastAPI(title=settings.APP_NAME, version="3.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-Requested-With"],
)

# Simple per-IP in-memory rate limit bucket (warm container defense; pair with edge WAF in prod)
_RATE_BUCKETS: dict[str, list[float]] = defaultdict(list)


@app.middleware("http")
async def security_csrf_and_rate_limit(request: Request, call_next):
    # CSRF check for cookie-authenticated mutations
    if request.method in {"POST", "PUT", "PATCH", "DELETE"} and request.url.path.startswith("/api/"):
        requested_with = request.headers.get("x-requested-with")
        origin = request.headers.get("origin")
        host = request.headers.get("x-forwarded-host") or request.headers.get("host") or ""
        if not requested_with and origin and host:
            origin_host = urlparse(origin).netloc.lower()
            expected_host = host.split(",")[0].strip().lower()
            if origin_host != expected_host:
                return JSONResponse(status_code=403, content={"error": "Cross-origin request rejected."})

    # Rate limit auth mutations (30 req / 60s per IP)
    if request.method == "POST" and request.url.path.startswith("/api/auth/"):
        client_ip = (request.headers.get("x-forwarded-for") or "").split(",")[0].strip() or (
            request.client.host if request.client else "unknown"
        )
        now = time.time()
        window = [t for t in _RATE_BUCKETS[client_ip] if now - t < 60]
        if len(window) >= 30:
            return JSONResponse(status_code=429, content={"error": "Too many requests. Please try again shortly."})
        window.append(now)
        _RATE_BUCKETS[client_ip] = window

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


@app.on_event("startup")
async def on_startup():
    if settings.MONGODB_URI:
        await ensure_indexes()


@app.get("/api/health")
async def health():
    return {
        "ok": True,
        "service": "briefaura-fastapi-groq-langgraph",
        "groqModel": settings.GROQ_MODEL,
        "groqConfigured": bool(settings.GROQ_API_KEY),
        "mongoConfigured": bool(settings.MONGODB_URI),
    }


app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(projects.router, prefix="/api/projects", tags=["projects"])
app.include_router(workflow.router, prefix="/api/workflow", tags=["workflow"])
app.include_router(blueprint.router, prefix="/api/blueprint", tags=["blueprint"])
