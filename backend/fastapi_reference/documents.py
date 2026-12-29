"""Secure PDF (PyMuPDF) and DOCX (python-docx) text extraction."""

import io
import fitz  # PyMuPDF
from docx import Document
from validation import sanitize_untrusted_text

MAX_UPLOAD_BYTES = 5 * 1024 * 1024


def extract_pdf_text(data: bytes) -> str:
    if len(data) > MAX_UPLOAD_BYTES:
        raise ValueError("PDF exceeds 5MB limit.")
    doc = fitz.open(stream=data, filetype="pdf")
    try:
        chunks = [page.get_text("text") for page in doc]
        return sanitize_untrusted_text("\n\n".join(chunks))
    finally:
        doc.close()


def extract_docx_text(data: bytes) -> str:
    if len(data) > MAX_UPLOAD_BYTES:
        raise ValueError("DOCX exceeds 5MB limit.")
    doc = Document(io.BytesIO(data))
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    return sanitize_untrusted_text("\n".join(paragraphs))
