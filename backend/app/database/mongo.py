"""MongoDB Atlas connection manager and collection index initialization."""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, IndexModel
from app.core.config import settings

_client: AsyncIOMotorClient | None = None
_indexes_ready = False
_indexes_lock = asyncio.Lock()


def get_client() -> AsyncIOMotorClient:
    global _client
    if _client is None:
        if not settings.MONGODB_URI:
            raise RuntimeError("MONGODB_URI is not configured.")
        _client = AsyncIOMotorClient(
            settings.MONGODB_URI,
            tz_aware=True,
            serverSelectionTimeoutMS=8000,
        )
    return _client


def get_db():
    return get_client()[settings.MONGODB_DB]


def collections():
    db = get_db()
    return {
        "users": db["users"],
        "sessions": db["sessions"],
        "projects": db["projects"],
        "requirements": db["requirements"],
        "clarification_questions": db["clarification_questions"],
        "answers": db["answers"],
        "scenarios": db["scenarios"],
        "alignments": db["alignments"],
        "blueprints": db["blueprints"],
        "workflow_checkpoints": db["workflow_checkpoints"],
    }


async def ensure_indexes():
    """Create case-insensitive unique indexes on users and strict uniqueness/lookup indexes."""
    col = collections()
    await col["users"].create_indexes([
        IndexModel([("usernameLower", ASCENDING)], unique=True, name="uniq_username_ci"),
        IndexModel([("emailLower", ASCENDING)], unique=True, name="uniq_email_ci"),
    ])
    await col["sessions"].create_index("tokenHash", unique=True, name="uniq_session_token")
    await col["sessions"].create_index("expiresAt", expireAfterSeconds=0, name="ttl_session_expires")
    await col["projects"].create_index("id", unique=True, name="uniq_project_id")
    await col["projects"].create_index([("ownerId", ASCENDING), ("updatedAt", ASCENDING)], name="idx_projects_owner_updated")
    await col["requirements"].create_index([("projectId", ASCENDING), ("ownerId", ASCENDING)])
    await col["clarification_questions"].create_index([("projectId", ASCENDING), ("ownerId", ASCENDING)])
    await col["answers"].create_index([("projectId", ASCENDING), ("ownerId", ASCENDING)])
    await col["scenarios"].create_index([("projectId", ASCENDING), ("ownerId", ASCENDING)])
    await col["alignments"].create_index([("projectId", ASCENDING), ("ownerId", ASCENDING)])
    await col["blueprints"].create_index([("projectId", ASCENDING), ("ownerId", ASCENDING)], unique=True, name="uniq_blueprint_project_owner")
    await col["workflow_checkpoints"].create_index([("projectId", ASCENDING), ("ownerId", ASCENDING)], unique=True, name="uniq_checkpoint_project_owner")


async def ensure_indexes_once() -> None:
    """Idempotently initialize indexes once per warm serverless container."""
    global _indexes_ready
    if _indexes_ready or not settings.MONGODB_URI:
        return
    async with _indexes_lock:
        if _indexes_ready:
            return
        await ensure_indexes()
        _indexes_ready = True
