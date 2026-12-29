"""ReportLab styled PDF generator for BriefAura project blueprints."""

import io
from typing import Any, Dict, List
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def generate_blueprint_pdf(project: Dict[str, Any], requirements: List[Dict[str, Any]]) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=0.6 * inch, rightMargin=0.6 * inch, topMargin=0.6 * inch, bottomMargin=0.6 * inch)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("BATitle", parent=styles["Heading1"], textColor=colors.HexColor("#111111"), fontSize=18, spaceAfter=8)
    section_style = ParagraphStyle("BASec", parent=styles["Heading2"], textColor=colors.HexColor("#111111"), fontSize=11, spaceBefore=12, spaceAfter=4)
    body_style = ParagraphStyle("BABody", parent=styles["Normal"], fontSize=9.5, leading=13, textColor=colors.HexColor("#222222"))

    bp = project.get("blueprint") or {}
    story = [
        Paragraph(f"BRIEFAURA BLUEPRINT — {bp.get('projectTitle', project.get('title', 'Untitled'))}", title_style),
        Spacer(1, 8),
        Paragraph("01 / EXECUTIVE SUMMARY", section_style),
        Paragraph(bp.get("executiveSummary") or project.get("executiveTakeaway") or project.get("rawDescription", ""), body_style),
    ]

    if requirements:
        story.append(Paragraph("02 / REQUIREMENTS LEDGER", section_style))
        rows = [["ID", "Category", "Title", "Status"]]
        for r in requirements:
            rows.append([
                r.get("id", ""),
                str(r.get("category", "")).upper(),
                r.get("title", "")[:60],
                str(r.get("confirmationStatus", "pending")).upper(),
            ])
        table = Table(rows, colWidths=[0.8 * inch, 1.1 * inch, 3.6 * inch, 1.1 * inch])
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#111111")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 1, colors.HexColor("#111111")),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]))
        story.append(table)

    for key, label in [
        ("functionalRequirements", "03 / FUNCTIONAL REQUIREMENTS"),
        ("nonFunctionalRequirements", "04 / NON-FUNCTIONAL REQUIREMENTS"),
        ("scopeIn", "05 / IN SCOPE"),
        ("scopeOut", "06 / EXPLICIT EXCLUSIONS"),
        ("constraintsAndDependencies", "07 / CONSTRAINTS & DEPENDENCIES"),
        ("acceptanceCriteria", "08 / ACCEPTANCE CRITERIA"),
        ("unresolvedQuestions", "09 / UNRESOLVED QUESTIONS"),
    ]:
        items = bp.get(key) or []
        if items:
            story.append(Paragraph(label, section_style))
            for item in items:
                story.append(Paragraph(f"• {item}", body_style))

    doc.build(story)
    return buf.getvalue()
