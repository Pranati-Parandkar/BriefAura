"""BriefAura FastAPI entrypoint deployable on Vercel Python runtime."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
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
