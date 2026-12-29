"""Security helpers: Argon2id password hashing, strength & compromised password checks, opaque session tokens."""

import hashlib
import re
import secrets
from datetime import datetime, timedelta, timezone
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

ph = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=4)

# Compact baseline set of widely compromised passwords to reject immediately
COMPROMISED_PASSWORDS = {
    "password1234!", "Password123!", "Qwerty123456!", "Admin123456!",
    "Welcome1234!", "Letmein12345!", "Iloveyou123!", "1234567890Aa!",
    "P@ssw0rd1234", "BriefAura123!", "Changeme123!", "Football123!",
}


def hash_password(plain: str) -> str:
    return ph.hash(plain)


def verify_password(hashed: str, plain: str) -> bool:
    try:
        return ph.verify(hashed, plain)
    except VerifyMismatchError:
        return False


def validate_password_strength(password: str) -> tuple[bool, str]:
    if len(password) < 12:
        return False, "Password must be at least 12 characters long."
    if not re.search(r"[A-Z]", password):
        return False, "Password must include at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return False, "Password must include at least one lowercase letter."
    if not re.search(r"\d", password):
        return False, "Password must include at least one number."
    if not re.search(r"[^A-Za-z0-9]", password):
        return False, "Password must include at least one special character."
    if password in COMPROMISED_PASSWORDS:
        return False, "This password appears in common breach lists. Choose a unique passphrase."
    return True, "Strong password."


def new_opaque_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def expires_in(seconds: int) -> datetime:
    return utcnow() + timedelta(seconds=seconds)
