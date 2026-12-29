"""Official Groq Python SDK service with configurable GROQ_MODEL, timeouts, retries, validation, and safe error handling."""

import json
import logging
import re
import time
from typing import Any, Callable, Dict, Type, TypeVar
from groq import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    Groq,
    RateLimitError,
)
from pydantic import BaseModel
from app.core.config import settings

logger = logging.getLogger("briefaura.groq")
T = TypeVar("T", bound=BaseModel)

# Safe upper bound for reasoning + structured JSON output on Groq (requires groq>=1.x)
DEFAULT_MAX_COMPLETION_TOKENS = 6144


def _strip_code_fence(raw: str) -> str:
    cleaned = raw.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


class GroqServiceError(RuntimeError):
    """Structured Groq error carrying HTTP-friendly status and safe user-facing message."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class GroqService:
    def __init__(self, client: Any | None = None, model: str | None = None) -> None:
        self.model = (model or settings.GROQ_MODEL or "openai/gpt-oss-120b").strip()
        if client is not None:
            self.client = client
            return
        api_key = settings.GROQ_API_KEY.strip()
        if not api_key:
            raise GroqServiceError(
                "GROQ_API_KEY is not configured on the server.", status_code=400
            )
        # Disable SDK-internal retries so our explicit backoff loop stays within serverless timeouts
        self.client = Groq(
            api_key=api_key,
            timeout=max(5.0, float(settings.GROQ_TIMEOUT_SECONDS)),
            max_retries=0,
        )

    def generate_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: Type[T] | None = None,
        validator: Callable[[Dict[str, Any]], Any] | None = None,
        max_completion_tokens: int = DEFAULT_MAX_COMPLETION_TOKENS,
        max_retries: int = 3,
    ) -> tuple[Any, Dict[str, Any]]:
        """Call Groq chat completions requesting structured JSON with explicit backoff retries."""
        last_error: Exception | None = None
        retry_feedback = ""

        for attempt in range(max_retries):
            try:
                effective_user = (
                    f"{user_prompt}\n\nPrevious attempt failed validation: {retry_feedback}\n"
                    "Return the COMPLETE valid JSON object with every required field."
                    if retry_feedback
                    else user_prompt
                )
                completion = self.client.chat.completions.create(
                    model=self.model,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": effective_user},
                    ],
                    response_format={"type": "json_object"},
                    temperature=0.2,
                    max_completion_tokens=max_completion_tokens,
                )
                choice = completion.choices[0] if getattr(completion, "choices", None) else None
                if choice is None:
                    raise ValueError("Groq returned no completion choices.")
                finish_reason = getattr(choice, "finish_reason", None)
                if finish_reason == "length":
                    raise ValueError("Response truncated due to token limit; output must be concise.")
                raw = (getattr(choice.message, "content", None) or "").strip()
                if not raw:
                    raise ValueError("Empty response received from Groq.")
                parsed = json.loads(_strip_code_fence(raw))
                if not isinstance(parsed, dict):
                    raise ValueError("Groq response must be a JSON object.")

                usage = {
                    "model": self.model,
                    "prompt_tokens": getattr(getattr(completion, "usage", None), "prompt_tokens", 0),
                    "completion_tokens": getattr(getattr(completion, "usage", None), "completion_tokens", 0),
                    "total_tokens": getattr(getattr(completion, "usage", None), "total_tokens", 0),
                }
                logger.info("Groq request succeeded (model=%s, tokens=%s)", self.model, usage["total_tokens"])

                if response_model is not None:
                    return response_model.model_validate(parsed), usage
                if validator is not None:
                    return validator(parsed), usage
                return parsed, usage

            except RateLimitError as exc:
                last_error = GroqServiceError(
                    "Groq API rate limit reached. Please wait a moment and try again.",
                    status_code=429,
                )
                wait_s = min(6.0, (2 ** attempt) * 0.75)
                logger.warning("Groq rate limit (attempt %s/%s): %s", attempt + 1, max_retries, type(exc).__name__)
                if attempt + 1 < max_retries:
                    time.sleep(wait_s)

            except (APITimeoutError, APIConnectionError) as exc:
                last_error = GroqServiceError(
                    "Groq API request timed out or could not connect. Please try again.",
                    status_code=504 if isinstance(exc, APITimeoutError) else 502,
                )
                wait_s = min(6.0, (2 ** attempt) * 0.75)
                logger.warning("Groq network error (attempt %s/%s): %s", attempt + 1, max_retries, type(exc).__name__)
                if attempt + 1 < max_retries:
                    time.sleep(wait_s)

            except APIStatusError as exc:
                status_code = int(getattr(exc, "status_code", 502) or 502)
                if status_code in (401, 403):
                    raise GroqServiceError(
                        "Unable to authenticate with Groq API. Please verify GROQ_API_KEY in Vercel environment variables.",
                        status_code=401,
                    ) from exc
                if status_code == 404:
                    raise GroqServiceError(
                        f"Configured GROQ_MODEL '{self.model}' is unavailable on this Groq account.",
                        status_code=400,
                    ) from exc
                if status_code == 429:
                    last_error = GroqServiceError(
                        "Groq API rate limit reached. Please wait a moment and try again.",
                        status_code=429,
                    )
                elif status_code < 500:
                    logger.error("Groq client error (%s): %s", status_code, type(exc).__name__)
                    raise GroqServiceError(
                        "Groq API rejected the request configuration. Please verify GROQ_MODEL and try again.",
                        status_code=400,
                    ) from exc
                else:
                    last_error = GroqServiceError(
                        "Groq API is temporarily unavailable. Please try again shortly.",
                        status_code=502,
                    )
                wait_s = min(6.0, (2 ** attempt) * 0.75)
                logger.warning("Groq server error %s (attempt %s/%s)", status_code, attempt + 1, max_retries)
                if attempt + 1 < max_retries:
                    time.sleep(wait_s)

            except (json.JSONDecodeError, ValueError) as exc:
                last_error = GroqServiceError(
                    "Groq returned an incomplete or invalid JSON response. Please try again.",
                    status_code=502,
                )
                retry_feedback = str(exc)[:400]
                logger.warning("Groq JSON validation error (attempt %s/%s): %s", attempt + 1, max_retries, retry_feedback)

            except GroqServiceError:
                raise

            except Exception as exc:
                # Never leak raw SDK/internal details (e.g., keys, unexpected TypeError stack traces)
                logger.exception("Unexpected Groq SDK failure: %s", type(exc).__name__)
                raise GroqServiceError(
                    "Groq AI service encountered an unexpected configuration error.",
                    status_code=500,
                ) from exc

        if isinstance(last_error, GroqServiceError):
            raise last_error
        raise GroqServiceError("Groq AI request failed after multiple attempts.", status_code=502)
