"""Blueprint CRUD & ReportLab PDF export API router."""

import io
from fastapi import APIRouter, Depends, HTTPException, Response
from reportlab.lib.pagesizes import A4
from reportlab.platypus import Paragraph, SimpleDocTemplate
from reportlab.lib.styles import getSampleStyleSheet
from app.api.auth import require_user
from app.core.security import utcnow
from app.database.mongo import collections

router = APIRouter()


@router.patch("/{project_id}")
async def update_blueprint(project_id: str, patch: dict, user=Depends(require_user)):
    col = collections()["blueprints"]
    updates = {**patch, "projectId": project_id, "ownerId": user["id"], "updatedAt": utcnow().isoformat()}
    await col.update_one({"projectId": project_id, "ownerId": user["id"]}, {"$set": updates}, upsert=True)
    return updates


@router.get("/{project_id}/export/pdf")
async def export_pdf(project_id: str, user=Depends(require_user)):
    proj = await collections()["projects"].find_one({"id": project_id, "ownerId": user["id"]}, {"_id": 0})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    bp = await collections()["blueprints"].find_one({"projectId": project_id, "ownerId": user["id"]}, {"_id": 0}) or {}

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4)
    styles = getSampleStyleSheet()
    story = [
        Paragraph(f"BriefAura Blueprint: {bp.get('projectTitle', proj.get('title', 'Untitled'))}", styles["Heading1"]),
        Paragraph(bp.get("executiveSummary", proj.get("rawDescription", "")), styles["Normal"]),
    ]
    doc.build(story)
    return Response(
        content=buf.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{project_id}-blueprint.pdf"'},
    )
