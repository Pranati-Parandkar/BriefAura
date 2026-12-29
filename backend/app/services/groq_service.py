"""Official Groq Python SDK service with configurable GROQ_MODEL, timeouts, retries, Pydantic validation, and usage tracking."""

import json
import logging
import re
import time
from typing import Any, Dict, Type, TypeVar
from groq import Groq, APIStatusError, APITimeoutError, RateLimitError
from pydantic import BaseModel
from app.core.config import settings

logger = logging.getLogger("briefaura.groq")
T = TypeVar("T", bound=BaseModel)


def _strip_code_fence(raw: str) -> str:
    cleaned = raw.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


class GroqService:
    def __init__(self, client: Any | None = None, model: str | None = None) -> None:
        if client is not None:
            self.client = client
            self.model = model or settings.GROQ_MODEL
            return
        if not settings.GROQ_API_KEY:
            raise RuntimeError("GROQ_API_KEY is not configured in environment.")
        self.client = Groq(
            api_key=settings.GROQ_API_KEY,
            timeout=settings.GROQ_TIMEOUT_SECONDS,
        )
        self.model = model or settings.GROQ_MODEL

    def generate_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: Type[T] | None = None,
        max_retries: int = 3,
    ) -> tuple[Any, Dict[str, Any]]:
        """Call Groq chat completions requesting structured JSON with exponential backoff on transient failures."""
        last_error: Exception | None = None
        for attempt in range(max_retries):
            try:
                completion = self.client.chat.completions.create(
                    model=self.model,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    response_format={"type": "json_object"},
                    temperature=0.2,
                    max_completion_tokens=6144,
                )
                raw = (completion.choices[0].message.content or "").strip()
                if not raw:
                    raise ValueError("Empty response received from Groq.")
                parsed = json.loads(_strip_code_fence(raw))
                usage = {
                    "model": self.model,
                    "prompt_tokens": getattr(completion.usage, "prompt_tokens", 0),
                    "completion_tokens": getattr(completion.usage, "completion_tokens", 0),
                    "total_tokens": getattr(completion.usage, "total_tokens", 0),
                }
                logger.info("Groq request succeeded: %s", usage)
                if response_model is not None:
                    return response_model.model_validate(parsed), usage
                return parsed, usage
            except (RateLimitError, APITimeoutError) as exc:
                last_error = exc
                wait_s = min(8.0, (2 ** attempt) * 0.75)
                logger.warning("Groq transient error (attempt %s/%s): %s", attempt + 1, max_retries, exc)
                if attempt + 1 < max_retries:
                    time.sleep(wait_s)
            except APIStatusError as exc:
                last_error = exc
                status_code = getattr(exc, "status_code", 500)
                if status_code < 500 and status_code != 429:
                    # Non-retryable client/auth error (e.g., 400, 401, 403, 404)
                    logger.error("Groq non-retryable API error (%s): %s", status_code, exc)
                    break
                wait_s = min(8.0, (2 ** attempt) * 0.75)
                logger.warning("Groq server error %s (attempt %s/%s): %s", status_code, attempt + 1, max_retries, exc)
                if attempt + 1 < max_retries:
                    time.sleep(wait_s)
            except (json.JSONDecodeError, ValueError) as exc:
                last_error = exc
                logger.warning("Groq JSON validation error (attempt %s/%s): %s", attempt + 1, max_retries, exc)
        raise RuntimeError(f"Groq request failed after {max_retries} attempts: {last_error}")
