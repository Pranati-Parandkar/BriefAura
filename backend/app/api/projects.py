"""Private per-user projects API router with strict ownerId authorization."""

import secrets
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from app.api.auth import require_user
from app.core.security import utcnow
from app.database.mongo import collections
from app.services.document_service import extract_docx, extract_pdf, sanitize_untrusted

router = APIRouter()


@router.get("")
async def list_projects(user=Depends(require_user)):
    col = collections()["projects"]
    return await col.find({"ownerId": user["id"]}, {"_id": 0}).sort("updatedAt", -1).to_list(length=200)


@router.post("", status_code=201)
async def create_project(payload: dict, user=Depends(require_user)):
    project_id = payload.get("id") or f"proj-{secrets.token_hex(6)}"
    now = utcnow().isoformat()
    doc = {
        **payload,
        "id": project_id,
        "ownerId": user["id"],
        "updatedAt": now,
        "createdAt": payload.get("createdAt") or now,
    }
    await collections()["projects"].update_one(
        {"id": project_id, "ownerId": user["id"]},
        {"$set": doc},
        upsert=True,
    )
    return doc


@router.get("/{project_id}")
async def get_project(project_id: str, user=Depends(require_user)):
    proj = await collections()["projects"].find_one(
        {"id": project_id, "ownerId": user["id"]}, {"_id": 0}
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    return proj


@router.delete("/{project_id}")
async def delete_project(project_id: str, user=Depends(require_user)):
    res = await collections()["projects"].delete_one({"id": project_id, "ownerId": user["id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Project not found.")
    return {"deleted": True, "id": project_id}


@router.post("/{project_id}/documents")
async def upload_document(project_id: str, file: UploadFile = File(...), user=Depends(require_user)):
    proj = await collections()["projects"].find_one({"id": project_id, "ownerId": user["id"]})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    data = await file.read()
    name = (file.filename or "doc").lower()
    if name.endswith(".pdf"):
        text = extract_pdf(data)
    elif name.endswith(".docx"):
        text = extract_docx(data)
    else:
        text = sanitize_untrusted(data.decode("utf-8", errors="replace"))
    entry = {"name": file.filename, "textContent": text, "uploadedAt": utcnow().isoformat()}
    await collections()["projects"].update_one(
        {"id": project_id, "ownerId": user["id"]},
        {"$push": {"documents": entry}},
    )
    return entry
