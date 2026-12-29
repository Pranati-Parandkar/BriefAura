"""Private per-user projects API router with strict ownerId authorization and safe document handling."""

import os
import secrets
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel, Field
from app.api.auth import require_user
from app.core.security import utcnow
from app.database.mongo import collections
from app.services.document_service import (
    ALLOWED_EXTENSIONS,
    MAX_BYTES,
    extract_docx,
    extract_pdf,
    sanitize_untrusted,
)

router = APIRouter()


class RequirementPatch(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    evidence: str | None = Field(default=None, max_length=2000)
    category: str | None = Field(default=None, pattern=r"^(confirmed|inferred|missing|conflicting)$")
    priority: str | None = Field(default=None, pattern=r"^(high|medium|low)$")
    confirmationStatus: str | None = Field(default=None, pattern=r"^(pending|confirmed|rejected)$")


def _sanitize_documents(docs):
    if not isinstance(docs, list):
        return []
    safe = []
    for d in docs[:10]:
        if not isinstance(d, dict):
            continue
        safe.append({
            "id": str(d.get("id", ""))[:80],
            "name": str(d.get("name", "document"))[:120],
            "mimeType": str(d.get("mimeType", "text/plain"))[:100],
            "size": int(d.get("size", 0)) if isinstance(d.get("size"), (int, float)) else 0,
            "kind": "text" if d.get("kind") == "text" else "binary",
            "textContent": sanitize_untrusted(str(d.get("textContent", "")), 8000) if d.get("textContent") else None,
        })
    return safe


def _clean_project_payload(payload: dict) -> dict:
    return {
        k: v
        for k, v in payload.items()
        if isinstance(k, str) and k != "_id" and not k.startswith("$") and "." not in k
    }


@router.get("")
async def list_projects(user=Depends(require_user)):
    col = collections()["projects"]
    return await col.find({"ownerId": user["id"]}, {"_id": 0}).sort("updatedAt", -1).to_list(length=200)


@router.post("", status_code=201)
async def create_project(payload: dict, user=Depends(require_user)):
    col = collections()["projects"]
    clean = _clean_project_payload(payload)
    project_id = str(clean.get("id") or f"proj-{secrets.token_hex(6)}").strip()
    if not project_id or "/" in project_id or len(project_id) > 100:
        raise HTTPException(status_code=400, detail="Invalid project ID.")
    existing = await col.find_one({"id": project_id}, {"_id": 0, "ownerId": 1})
    if existing and existing.get("ownerId") != user["id"]:
        raise HTTPException(status_code=403, detail="Access denied.")
    now = utcnow().isoformat()
    doc = {
        **clean,
        "id": project_id,
        "ownerId": user["id"],
        "title": str(clean.get("title") or "Untitled Brief")[:200],
        "documents": _sanitize_documents(clean.get("documents")),
        "updatedAt": now,
        "createdAt": clean.get("createdAt") or now,
    }
    await col.update_one({"id": project_id, "ownerId": user["id"]}, {"$set": doc}, upsert=True)
    return doc


@router.get("/{project_id}")
async def get_project(project_id: str, user=Depends(require_user)):
    proj = await collections()["projects"].find_one(
        {"id": project_id, "ownerId": user["id"]}, {"_id": 0}
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    return proj


@router.put("/{project_id}")
async def update_project(project_id: str, payload: dict, user=Depends(require_user)):
    col = collections()["projects"]
    if not project_id or "/" in project_id or len(project_id) > 100:
        raise HTTPException(status_code=400, detail="Invalid project ID.")
    existing = await col.find_one({"id": project_id}, {"_id": 0})
    if existing and existing.get("ownerId") != user["id"]:
        raise HTTPException(status_code=403, detail="Access denied.")
    now = utcnow().isoformat()
    clean = _clean_project_payload(payload)
    doc = {
        **(existing or {}),
        **clean,
        "id": project_id,
        "ownerId": user["id"],
        "documents": _sanitize_documents(clean.get("documents", (existing or {}).get("documents"))),
        "updatedAt": now,
    }
    await col.update_one({"id": project_id, "ownerId": user["id"]}, {"$set": doc}, upsert=True)
    return doc


@router.delete("/{project_id}")
async def delete_project(project_id: str, user=Depends(require_user)):
    res = await collections()["projects"].delete_one({"id": project_id, "ownerId": user["id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Project not found.")
    await collections()["blueprints"].delete_many({"projectId": project_id, "ownerId": user["id"]})
    await collections()["workflow_checkpoints"].delete_many({"projectId": project_id, "ownerId": user["id"]})
    return {"deleted": True, "id": project_id}


@router.get("/{project_id}/requirements")
async def list_requirements(project_id: str, user=Depends(require_user)):
    proj = await collections()["projects"].find_one(
        {"id": project_id, "ownerId": user["id"]}, {"_id": 0, "requirements": 1}
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    return proj.get("requirements", [])


@router.patch("/{project_id}/requirements/{req_id}")
async def patch_requirement(project_id: str, req_id: str, patch: RequirementPatch, user=Depends(require_user)):
    col = collections()["projects"]
    proj = await col.find_one({"id": project_id, "ownerId": user["id"]}, {"_id": 0})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    reqs = proj.get("requirements", [])
    updated = None
    now = utcnow().isoformat()
    patch_data = patch.model_dump(exclude_none=True)
    for idx, r in enumerate(reqs):
        if r.get("id") == req_id:
            reqs[idx] = {**r, **patch_data, "id": req_id, "updatedAt": now}
            updated = reqs[idx]
            break
    if updated is None:
        raise HTTPException(status_code=404, detail="Requirement not found.")
    await col.update_one(
        {"id": project_id, "ownerId": user["id"]},
        {"$set": {"requirements": reqs, "updatedAt": now}},
    )
    return updated


@router.post("/{project_id}/documents")
async def upload_document(project_id: str, file: UploadFile = File(...), user=Depends(require_user)):
    proj = await collections()["projects"].find_one({"id": project_id, "ownerId": user["id"]})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    safe_name = os.path.basename(file.filename or "doc.txt")[:120]
    ext = os.path.splitext(safe_name)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext or 'unknown'}")
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds 5MB limit.")
    try:
        if ext == ".pdf":
            text = extract_pdf(data)
        elif ext == ".docx":
            text = extract_docx(data)
        else:
            text = sanitize_untrusted(data.decode("utf-8", errors="replace"))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    entry = {"name": safe_name, "textContent": text, "uploadedAt": utcnow().isoformat()}
    await collections()["projects"].update_one(
        {"id": project_id, "ownerId": user["id"]},
        {"$push": {"documents": entry}},
    )
    return entry
