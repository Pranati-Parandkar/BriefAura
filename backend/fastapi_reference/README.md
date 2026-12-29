# BriefAura — Optional Python FastAPI + MongoDB Backend

The running web application uses the built-in Express server (`server.ts`) for Gemini AI processing and a JSON file repository (`data/projects.json`) for zero-setup persistence.

When you want to connect a Python FastAPI + MongoDB backend:

1. Install dependencies:
   ```bash
   pip install fastapi uvicorn motor pydantic
   ```
2. Set environment variables:
   ```bash
   export MONGO_URI="mongodb://localhost:27017"
   export MONGO_DB="briefaura"
   ```
3. Run the server:
   ```bash
   uvicorn main:app --reload --port 8000
   ```
4. Open **Settings → Persistence Backend Adapter** in BriefAura, switch to **FastAPI + MongoDB**, enter `http://localhost:8000`, and click **Test Connection**.
