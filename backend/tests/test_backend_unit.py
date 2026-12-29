"""Python backend unit tests (stdlib-only compatible for environments without optional AI/DB packages)."""

import importlib.util
import json
import os
import py_compile
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock

BACKEND_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_ROOT not in sys.path:
    sys.path.insert(0, BACKEND_ROOT)


class TestBackendModulesCompile(unittest.TestCase):
    def test_all_python_files_compile(self):
        app_dir = os.path.join(BACKEND_ROOT, "app")
        compiled = 0
        for root, _, files in os.walk(app_dir):
            for fname in files:
                if fname.endswith(".py"):
                    full = os.path.join(root, fname)
                    py_compile.compile(full, doraise=True)
                    compiled += 1
        self.assertGreaterEqual(compiled, 10)


class TestPasswordAndSecurityRules(unittest.TestCase):
    def test_argon2_if_available(self):
        if importlib.util.find_spec("argon2") is None:
            self.skipTest("argon2-cffi not installed in preview sandbox")
        from app.core.security import hash_password, validate_password_strength, verify_password

        h = hash_password("Cedar!Harbor#2026")
        self.assertTrue(verify_password(h, "Cedar!Harbor#2026"))
        self.assertFalse(verify_password(h, "wrong"))
        self.assertFalse(verify_password("bad-hash", "x"))
        self.assertFalse(validate_password_strength("PASSWORD123!")[0])
        self.assertTrue(validate_password_strength("Cedar!Harbor#2026")[0])


class TestGroqServiceMocked(unittest.TestCase):
    def test_groq_code_fence_strip_and_mocked_json(self):
        if importlib.util.find_spec("groq") is None:
            self.skipTest("groq SDK not installed in preview sandbox")
        from app.services.groq_service import GroqService

        mock_client = MagicMock()
        mock_completion = SimpleNamespace(
            choices=[SimpleNamespace(finish_reason="stop", message=SimpleNamespace(content='```json\n{"requirements": [{"id": "REQ-001"}]}\n```'))],
            usage=SimpleNamespace(prompt_tokens=10, completion_tokens=5, total_tokens=15),
        )
        mock_client.chat.completions.create.return_value = mock_completion
        svc = GroqService(client=mock_client, model="openai/gpt-oss-120b")
        data, usage = svc.generate_json(system_prompt="sys", user_prompt="user")
        self.assertEqual(data["requirements"][0]["id"], "REQ-001")
        self.assertEqual(usage["total_tokens"], 15)
        call_kwargs = mock_client.chat.completions.create.call_args.kwargs
        self.assertEqual(call_kwargs["model"], "openai/gpt-oss-120b")
        self.assertEqual(call_kwargs["max_completion_tokens"], 6144)
        self.assertEqual(call_kwargs["response_format"], {"type": "json_object"})


class TestDeploymentConfigSync(unittest.TestCase):
    def test_root_and_backend_requirements_match_with_groq_v1(self):
        repo_root = os.path.abspath(os.path.join(BACKEND_ROOT, ".."))
        root_req = os.path.join(repo_root, "requirements.txt")
        back_req = os.path.join(BACKEND_ROOT, "requirements.txt")
        self.assertTrue(os.path.exists(root_req), "Root requirements.txt must exist for Vercel")
        with open(root_req, "r", encoding="utf-8") as f:
            root_txt = f.read().strip()
        with open(back_req, "r", encoding="utf-8") as f:
            back_txt = f.read().strip()
        self.assertEqual(root_txt, back_txt)
        self.assertIn("groq==1.7.0", root_txt)
        self.assertNotIn("google-genai", root_txt)

    def test_vercel_json_routes_api_to_fastapi(self):
        repo_root = os.path.abspath(os.path.join(BACKEND_ROOT, ".."))
        with open(os.path.join(repo_root, "vercel.json"), "r", encoding="utf-8") as f:
            cfg = json.load(f)
        self.assertTrue(any(r.get("src") == "/api/(.*)" and r.get("dest") == "backend/app/main.py" for r in cfg.get("routes", [])))
        self.assertNotIn("functions", cfg)  # Legacy builds and functions cannot coexist in vercel.json


class TestLangGraphWorkflowLogic(unittest.TestCase):
    def test_validation_and_resume_router_if_available(self):
        if importlib.util.find_spec("langgraph") is None or importlib.util.find_spec("motor") is None:
            self.skipTest("langgraph/motor not installed in preview sandbox")
        from app.workflows.brief_graph import classify_node, entry_router, validate_node

        state = {
            "requirements": [
                {"id": "REQ-001", "title": "Tight budget", "description": "low cost MVP", "category": "confirmed", "confirmationStatus": "confirmed"},
                {"id": "REQ-001", "title": "Real-time video calling", "description": "native iOS real-time video", "category": "inferred"},
            ]
        }
        classified = classify_node(state)
        self.assertEqual(len({r["id"] for r in classified["requirements"]}), 2)
        self.assertEqual(classified["requirements"][0]["confirmationStatus"], "pending")
        validated = validate_node(classified)
        self.assertTrue(validated["requirements"][0]["contradictionWith"])
        self.assertEqual(entry_router({"human_approved": True, "requirements": validated["requirements"]}), "scenarios")
        self.assertEqual(entry_router({"human_approved": False, "requirements": validated["requirements"]}), "extract_text")


if __name__ == "__main__":
    unittest.main()
