"""Official Groq Python SDK service with configurable GROQ_MODEL, retries, Pydantic validation, and usage tracking."""

import json
import logging
import time
from typing import Any, Dict, Type, TypeVar
from groq import Groq, APIStatusError, APITimeoutError, RateLimitError
from pydantic import BaseModel
from app.core.config import settings

logger = logging.getLogger("briefaura.groq")
T = TypeVar("T", bound=BaseModel)


class GroqService:
    def __init__(self) -> None:
        if not settings.GROQ_API_KEY:
            raise RuntimeError("GROQ_API_KEY is not configured in environment.")
        self.client = Groq(api_key=settings.GROQ_API_KEY)
        self.model = settings.GROQ_MODEL

    def generate_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: Type[T] | None = None,
        max_retries: int = 3,
    ) -> tuple[Any, Dict[str, Any]]:
        """Call Groq chat completions requesting structured JSON with exponential backoff."""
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
                )
                raw = completion.choices[0].message.content or "{}"
                parsed = json.loads(raw)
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
            except (RateLimitError, APITimeoutError, APIStatusError) as exc:
                last_error = exc
                wait_s = min(8.0, (2 ** attempt) * 0.75)
                logger.warning("Groq transient error (attempt %s/%s): %s", attempt + 1, max_retries, exc)
                time.sleep(wait_s)
            except (json.JSONDecodeError, ValueError) as exc:
                last_error = exc
                logger.warning("Groq JSON validation error (attempt %s/%s): %s", attempt + 1, max_retries, exc)
        raise RuntimeError(f"Groq request failed after {max_retries} attempts: {last_error}")
