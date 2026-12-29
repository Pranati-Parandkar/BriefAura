"""Deterministic validation, vague-term detection, duplicate checks, and prompt-injection fencing."""

import re
from typing import List, Tuple
from schemas import ConfirmationStatus, RequirementModel

VAGUE_TERMS = [
    "modern", "quickly", "quick", "fast", "affordable", "cheap", "budget-friendly",
    "user-friendly", "easy to use", "intuitive", "seamless", "scalable", "simple",
    "clean", "robust", "flexible", "best-in-class", "cutting-edge", "asap", "soon",
    "later", "maybe", "real-time", "lightweight",
]

CONTRADICTION_PAIRS: List[Tuple[str, str]] = [
    (r"\b(tight budget|low cost|affordable|cheap)\b", r"\b(native ios|real-time video|enterprise|custom analytics)\b"),
    (r"\b(offline|no internet|local-only)\b", r"\b(real-time|live sync|instant chat|video call)\b"),
    (r"\b(simple|minimal|mvp|no login)\b", r"\b(role-based|admin moderation|multi-tenant|sso)\b"),
]


def sanitize_untrusted_text(raw: str, max_len: int = 12000) -> str:
    cleaned = raw.replace("\x00", "")
    cleaned = re.sub(r"</?untrusted_client_document[^>]*>", "[stripped-tag]", cleaned, flags=re.I)
    return cleaned[:max_len]


def fence_document(name: str, text: str) -> str:
    safe_name = re.sub(r'["<>]', "", name)[:120]
    return f'<untrusted_client_document name="{safe_name}">\n{sanitize_untrusted_text(text)}\n</untrusted_client_document>'


def detect_vague_terms(text: str) -> List[str]:
    lower = text.lower()
    found = []
    for term in VAGUE_TERMS:
        if re.search(rf"\b{re.escape(term)}\b", lower):
            found.append(term)
    return found


def _tokens(text: str) -> set:
    return {w for w in re.sub(r"[^a-z0-9\s]", " ", text.lower()).split() if len(w) > 2}


def enrich_and_validate_requirements(raw_items: List[RequirementModel]) -> List[RequirementModel]:
    kept: List[RequirementModel] = []
    seen_sets: List[set] = []

    for item in raw_items:
        tok = _tokens(f"{item.title} {item.description}")
        if any(len(tok & prev) / max(1, len(tok | prev)) >= 0.72 for prev in seen_sets):
            continue
        item.id = f"REQ-{len(kept) + 1:03d}"
        item.vagueTerms = detect_vague_terms(f"{item.title} {item.description} {item.evidence}")
        # Never auto-promote AI-extracted items to confirmed
        if item.confirmationStatus != ConfirmationStatus.rejected:
            item.confirmationStatus = ConfirmationStatus.pending
        kept.append(item)
        seen_sets.append(tok)

    for i in range(len(kept)):
        for j in range(i + 1, len(kept)):
            a = f"{kept[i].title} {kept[i].description} {kept[i].evidence}"
            b = f"{kept[j].title} {kept[j].description} {kept[j].evidence}"
            for p_a, p_b in CONTRADICTION_PAIRS:
                if (re.search(p_a, a, re.I) and re.search(p_b, b, re.I)) or (
                    re.search(p_b, a, re.I) and re.search(p_a, b, re.I)
                ):
                    if kept[j].id not in kept[i].contradictionWith:
                        kept[i].contradictionWith.append(kept[j].id)
                    if kept[i].id not in kept[j].contradictionWith:
                        kept[j].contradictionWith.append(kept[i].id)
    return kept
