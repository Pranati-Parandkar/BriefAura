"""Blueprint CRUD & full XML-escaped ReportLab PDF export API router."""

import io
import re
from xml.sax.saxutils import escape
from fastapi import APIRouter, Depends, HTTPException, Response
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer
from app.api.auth import require_user
from app.core.security import utcnow
from app.database.mongo import collections

router = APIRouter()


def _safe(text: object) -> str:
    return escape(str(text if text is not None else ""))


def build_blueprint_pdf_bytes(proj: dict, bp: dict) -> bytes:
    """Generate a complete, XML-safe ReportLab PDF containing all blueprint sections and TBC markers."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=42, rightMargin=42, topMargin=42, bottomMargin=42)
    styles = getSampleStyleSheet()
    section_style = ParagraphStyle(
        "BriefSection",
        parent=styles["Heading2"],
        fontSize=11,
        spaceBefore=12,
        spaceAfter=6,
        textColor=colors.HexColor("#111111"),
    )
    body_style = ParagraphStyle(
        "BriefBody",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13.5,
        spaceAfter=4,
    )
    bullet_style = ParagraphStyle(
        "BriefBullet",
        parent=body_style,
        leftIndent=14,
        firstLineIndent=-8,
    )

    story = [
        Paragraph(f"BriefAura Project Blueprint: {_safe(bp.get('projectTitle') or proj.get('title') or 'Untitled Project')}", styles["Heading1"]),
        Spacer(1, 6),
    ]

    if bp.get("selectedScenarioName"):
        story.append(Paragraph(f"<b>Selected Delivery Path:</b> {_safe(bp.get('selectedScenarioName'))}", body_style))

    def add_list(heading: str, items: list | None, prefix: str = "• "):
        if not items:
            return
        story.append(Paragraph(_safe(heading), section_style))
        for item in items:
            story.append(Paragraph(f"{_safe(prefix)}{_safe(item)}", bullet_style))

    story.append(Paragraph("01 / Executive Summary", section_style))
    story.append(Paragraph(_safe(bp.get("executiveSummary") or proj.get("executiveTakeaway") or proj.get("rawDescription") or "No summary provided."), body_style))

    if bp.get("problemStatement"):
        story.append(Paragraph("02 / Problem Statement & Objectives", section_style))
        story.append(Paragraph(_safe(bp["problemStatement"]), body_style))
        for obj in bp.get("objectives") or []:
            story.append(Paragraph(f"• {_safe(obj)}", bullet_style))

    add_list("Target Users", bp.get("targetUsers"))

    reqs = proj.get("requirements") or []
    if reqs:
        story.append(Paragraph("03 / Requirement Discovery Matrix", section_style))
        for r in reqs:
            if not isinstance(r, dict):
                continue
            status = str(r.get("confirmationStatus") or "pending").upper()
            vague = f" [Vague: {', '.join(r['vagueTerms'])}]" if r.get("vagueTerms") else ""
            story.append(
                Paragraph(
                    f"• <b>{_safe(r.get('id', 'REQ'))}</b> [{_safe(r.get('category', 'inferred')).upper()} | {_safe(status)}] "
                    f"{_safe(r.get('title', ''))}{_safe(vague)} — {_safe(r.get('description', ''))} "
                    f"<i>(Quote: \"{_safe(r.get('evidence', 'No direct quote'))}\")</i>",
                    bullet_style,
                )
            )

    add_list("04 / In Scope", bp.get("scopeIn"))
    add_list("Explicit Scope Exclusions", bp.get("scopeOut"))
    add_list("05 / Functional Requirements", bp.get("functionalRequirements"))
    add_list("Non-Functional Requirements", bp.get("nonFunctionalRequirements"))
    add_list("06 / Constraints & Dependencies", bp.get("constraintsAndDependencies"))
    add_list("User Flows", bp.get("userFlows"))

    if bp.get("architectureNotes"):
        story.append(Paragraph("07 / Architecture Notes", section_style))
        story.append(Paragraph(_safe(bp["architectureNotes"]), body_style))
    if bp.get("suggestedStack"):
        story.append(Paragraph(f"<b>Suggested Stack:</b> {_safe(', '.join(str(s) for s in bp['suggestedStack']))}", body_style))

    milestones = bp.get("milestones") or []
    if milestones:
        story.append(Paragraph("08 / Delivery Milestones", section_style))
        for m in milestones:
            if not isinstance(m, dict):
                continue
            story.append(Paragraph(f"<b>{_safe(m.get('phase', 'Phase'))}</b> ({_safe(m.get('duration', 'TBC'))})", body_style))
            for d in m.get("deliverables") or []:
                story.append(Paragraph(f"• {_safe(d)}", bullet_style))

    risks = bp.get("risksAndMitigations") or []
    if risks:
        story.append(Paragraph("09 / Risks & Mitigations", section_style))
        for rm in risks:
            if not isinstance(rm, dict):
                continue
            story.append(Paragraph(f"• <b>Risk:</b> {_safe(rm.get('risk', ''))} — <b>Mitigation:</b> {_safe(rm.get('mitigation', ''))}", bullet_style))

    add_list("Acceptance Criteria", bp.get("acceptanceCriteria"))

    unresolved = [f"[TBC] {q}" for q in (bp.get("unresolvedQuestions") or [])]
    for q in proj.get("questions") or []:
        if isinstance(q, dict) and not str(q.get("answer") or "").strip():
            unresolved.append(f"[TBC] {q.get('id', 'Q')}: {q.get('question', '')}")
    add_list("Unresolved Questions (TBC)", unresolved, prefix="• ")

    doc.build(story)
    return buf.getvalue()


@router.patch("/{project_id}")
async def update_blueprint(project_id: str, patch: dict, user=Depends(require_user)):
    proj = await collections()["projects"].find_one({"id": project_id, "ownerId": user["id"]}, {"_id": 0, "id": 1})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    col = collections()["blueprints"]
    updates = {**patch, "projectId": project_id, "ownerId": user["id"], "updatedAt": utcnow().isoformat()}
    await col.update_one({"projectId": project_id, "ownerId": user["id"]}, {"$set": updates}, upsert=True)
    return updates


@router.get("/{project_id}/export/pdf")
async def export_pdf(project_id: str, user=Depends(require_user)):
    proj = await collections()["projects"].find_one({"id": project_id, "ownerId": user["id"]}, {"_id": 0})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    bp = await collections()["blueprints"].find_one({"projectId": project_id, "ownerId": user["id"]}, {"_id": 0}) or proj.get("blueprint") or {}
    pdf_bytes = build_blueprint_pdf_bytes(proj, bp)
    safe_slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", project_id).strip("-") or "blueprint"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{safe_slug}-blueprint.pdf"'},
    )
