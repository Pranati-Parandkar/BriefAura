"""Async MongoDB collections for BriefAura (Motor driver)."""

import os
from motor.motor_asyncio import AsyncIOMotorClient

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB = os.getenv("MONGO_DB", "briefaura")

client = AsyncIOMotorClient(MONGO_URI)
db = client[MONGO_DB]

projects_col = db["projects"]
requirements_col = db["requirements"]
answers_col = db["answers"]
scenarios_col = db["scenarios"]
alignment_col = db["alignment"]
blueprints_col = db["blueprints"]
revisions_col = db["revisions"]
