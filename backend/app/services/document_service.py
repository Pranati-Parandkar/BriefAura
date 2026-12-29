"""Document extraction service (PyMuPDF + python-docx) with prompt-injection fencing."""

import io
import re
import fitz
from docx import Document

MAX_BYTES = 5 * 1024 * 1024


def sanitize_untrusted(raw: str, max_len: int = 12000) -> str:
    cleaned = raw.replace("\x00", "")
    cleaned = re.sub(r"</?untrusted_client_document[^>]*>", "[stripped]", cleaned, flags=re.I)
    return cleaned[:max_len]


def fence_untrusted_doc(name: str, text: str) -> str:
    safe = re.sub(r'["<>]', "", name)[:120]
    return f'<untrusted_client_document name="{safe}">\n{sanitize_untrusted(text)}\n</untrusted_client_document>'


def extract_pdf(data: bytes) -> str:
    if len(data) > MAX_BYTES:
        raise ValueError("PDF exceeds 5MB limit.")
    pdf = fitz.open(stream=data, filetype="pdf")
    try:
        return sanitize_untrusted("\n\n".join(page.get_text("text") for page in pdf))
    finally:
        pdf.close()


def extract_docx(data: bytes) -> str:
    if len(data) > MAX_BYTES:
        raise ValueError("DOCX exceeds 5MB limit.")
    doc = Document(io.BytesIO(data))
    return sanitize_untrusted("\n".join(p.text for p in doc.paragraphs if p.text.strip()))
