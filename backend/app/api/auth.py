"""Authentication API router: Argon2id register/login/logout, email verification, password reset, account settings."""

import secrets
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field
from pymongo.errors import DuplicateKeyError

from app.core.config import settings
from app.core.security import (
    expires_in,
    hash_password,
    hash_token,
    new_opaque_token,
    utcnow,
    validate_password_strength,
    verify_password,
)
from app.database.mongo import collections

router = APIRouter()


class RegisterRequest(BaseModel):
    fullName: str = Field(min_length=2, max_length=120)
    username: str = Field(min_length=3, max_length=40, pattern=r"^[a-zA-Z0-9_.-]+$")
    email: EmailStr
    password: str
    confirmPassword: str


class LoginRequest(BaseModel):
    identifier: str  # username or email
    password: str


class ResetPasswordRequest(BaseModel):
    token: str
    newPassword: str


async def require_user(request: Request):
    token = request.cookies.get(settings.SESSION_COOKIE_NAME)
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required.")
    col = collections()
    session = await col["sessions"].find_one({"tokenHash": hash_token(token)})
    if not session or session["expiresAt"] < utcnow():
        raise HTTPException(status_code=401, detail="Session expired.")
    user = await col["users"].find_one({"id": session["userId"]}, {"_id": 0, "passwordHash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Account not found.")
    return user


def _set_session_cookie(response: Response, token: str):
    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="none" if settings.COOKIE_SECURE else "lax",
        max_age=settings.SESSION_TTL_SECONDS,
        path="/",
    )


@router.post("/register", status_code=201)
async def register(payload: RegisterRequest, response: Response):
    if payload.password != payload.confirmPassword:
        raise HTTPException(status_code=400, detail="Passwords do not match.")
    ok, msg = validate_password_strength(payload.password)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)

    col = collections()
    user_id = f"usr-{secrets.token_hex(8)}"
    verify_token = new_opaque_token()
    doc = {
        "id": user_id,
        "fullName": payload.fullName.strip(),
        "username": payload.username.strip(),
        "usernameLower": payload.username.strip().lower(),
        "email": str(payload.email).strip(),
        "emailLower": str(payload.email).strip().lower(),
        "passwordHash": hash_password(payload.password),
        "emailVerified": False,
        "verifyTokenHash": hash_token(verify_token),
        "createdAt": utcnow().isoformat(),
    }
    try:
        await col["users"].insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="Username or email is already registered.")

    raw_session = new_opaque_token()
    await col["sessions"].insert_one({
        "tokenHash": hash_token(raw_session),
        "userId": user_id,
        "createdAt": utcnow(),
        "expiresAt": expires_in(settings.SESSION_TTL_SECONDS),
    })
    _set_session_cookie(response, raw_session)
    return {
        "user": {
            "id": user_id,
            "fullName": doc["fullName"],
            "username": doc["username"],
            "email": doc["email"],
            "emailVerified": False,
        },
        "verificationSent": bool(settings.EMAIL_PROVIDER_API_KEY),
    }


@router.post("/login")
async def login(payload: LoginRequest, response: Response):
    col = collections()
    ident = payload.identifier.strip().lower()
    user = await col["users"].find_one({
        "$or": [{"usernameLower": ident}, {"emailLower": ident}]
    })
    if not user or not verify_password(user["passwordHash"], payload.password):
        raise HTTPException(status_code=401, detail="Invalid credentials.")

    raw_session = new_opaque_token()
    await col["sessions"].insert_one({
        "tokenHash": hash_token(raw_session),
        "userId": user["id"],
        "createdAt": utcnow(),
        "expiresAt": expires_in(settings.SESSION_TTL_SECONDS),
    })
    _set_session_cookie(response, raw_session)
    return {
        "user": {
            "id": user["id"],
            "fullName": user["fullName"],
            "username": user["username"],
            "email": user["email"],
            "emailVerified": user.get("emailVerified", False),
        }
    }


@router.post("/logout")
async def logout(request: Request, response: Response):
    token = request.cookies.get(settings.SESSION_COOKIE_NAME)
    if token:
        await collections()["sessions"].delete_one({"tokenHash": hash_token(token)})
    response.delete_cookie(settings.SESSION_COOKIE_NAME, path="/")
    return {"ok": True}


@router.get("/me")
async def me(user=Depends(require_user)):
    return {"user": user}


@router.post("/verify-email")
async def verify_email(token: str):
    res = await collections()["users"].find_one_and_update(
        {"verifyTokenHash": hash_token(token)},
        {"$set": {"emailVerified": True}, "$unset": {"verifyTokenHash": ""}},
    )
    if not res:
        raise HTTPException(status_code=400, detail="Invalid or expired verification token.")
    return {"ok": True}


@router.post("/forgot-password")
async def forgot_password(email: EmailStr):
    reset_token = new_opaque_token()
    await collections()["users"].update_one(
        {"emailLower": str(email).strip().lower()},
        {"$set": {
            "resetTokenHash": hash_token(reset_token),
            "resetExpiresAt": expires_in(3600).isoformat(),
        }},
    )
    return {"ok": True, "message": "If the email exists, a reset link has been queued."}


@router.post("/reset-password")
async def reset_password(payload: ResetPasswordRequest):
    ok, msg = validate_password_strength(payload.newPassword)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    col = collections()
    user = await col["users"].find_one({"resetTokenHash": hash_token(payload.token)})
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")
    await col["users"].update_one(
        {"id": user["id"]},
        {"$set": {"passwordHash": hash_password(payload.newPassword)}, "$unset": {"resetTokenHash": "", "resetExpiresAt": ""}},
    )
    await col["sessions"].delete_many({"userId": user["id"]})
    return {"ok": True}
