# BriefAura Backend (`backend/app`)

Production Python + FastAPI backend for BriefAura using:
- **FastAPI** async REST APIs (`app/main.py`)
- **Groq API** with configurable `GROQ_MODEL` (`app/services/groq_service.py`)
- **LangGraph** 10-stage resumable workflow with MongoDB checkpoints (`app/workflows/brief_graph.py`)
- **MongoDB Atlas** via `motor` with case-insensitive unique indexes on `usernameLower` and `emailLower` (`app/database/mongo.py`)
- **Argon2id** password hashing, 12+ character policy, compromised-password check, and `HttpOnly` cookie sessions (`app/core/security.py`, `app/api/auth.py`)
- **PyMuPDF** (`.pdf`) and **python-docx** (`.docx`) extraction with prompt-injection fencing (`app/services/document_service.py`)
- **ReportLab** PDF export support

## Environment Variables

Configure these in Vercel Project Settings (or `.env` locally — never commit real secrets):

- `GROQ_API_KEY`
- `GROQ_MODEL` (default: `llama-3.3-70b-versatile`)
- `MONGODB_URI`
- `MONGODB_DB` (default: `briefaura`)
- `SESSION_SECRET`
- `APP_ORIGIN`
- `EMAIL_PROVIDER_API_KEY` (required to deliver real verification and password reset emails)

## Local Run

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Vercel Deployment

The root `vercel.json` routes `/api/(.*)` to `backend/app/main.py` using `@vercel/python` and serves the built frontend from `dist`.
