"""Security helpers: Argon2id password hashing, strength & compromised password checks, opaque session tokens."""

import hashlib
import re
import secrets
from datetime import datetime, timedelta, timezone
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

ph = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=4)

# Lowercased baseline set of widely compromised passwords to reject immediately
COMPROMISED_PASSWORDS_LOWER = {
    "password123!",
    "password1234!",
    "qwerty123456!",
    "admin123456!",
    "welcome1234!",
    "letmein12345!",
    "iloveyou123!",
    "1234567890aa!",
    "p@ssw0rd1234",
    "p@ssword1234!",
    "briefaura123!",
    "changeme123!",
    "football123!",
    "sunshine123!",
    "monkey123456!",
}


def hash_password(plain: str) -> str:
    return ph.hash(plain)


def verify_password(hashed: str, plain: str) -> bool:
    if not hashed or not plain:
        return False
    try:
        return ph.verify(hashed, plain)
    except (VerifyMismatchError, InvalidHashError, VerificationError):
        return False


def validate_password_strength(password: str) -> tuple[bool, str]:
    if not isinstance(password, str) or len(password) < 12:
        return False, "Password must be at least 12 characters long."
    if not re.search(r"[A-Z]", password):
        return False, "Password must include at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return False, "Password must include at least one lowercase letter."
    if not re.search(r"\d", password):
        return False, "Password must include at least one number."
    if not re.search(r"[^A-Za-z0-9]", password):
        return False, "Password must include at least one special character."
    if password.lower() in COMPROMISED_PASSWORDS_LOWER:
        return False, "This password appears in common breach lists. Choose a unique passphrase."
    return True, "Strong password."


def new_opaque_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def ensure_utc(dt: datetime | str) -> datetime:
    if isinstance(dt, str):
        parsed = datetime.fromisoformat(dt.replace("Z", "+00:00"))
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def expires_in(seconds: int) -> datetime:
    return utcnow() + timedelta(seconds=seconds)
