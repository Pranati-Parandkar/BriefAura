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


def _clean_model_name(raw: str | None) -> str:
    val = (raw or "openai/gpt-oss-120b").strip()
    if len(val) >= 2 and val[0] == val[-1] and val[0] in {"'", '"'}:
        val = val[1:-1].strip()
    return val or "openai/gpt-oss-120b"


def _strip_code_fence(raw: str) -> str:
    cleaned = raw.strip()
    # Remove any <think>...</think> reasoning block if a model emits inline tags
    cleaned = re.sub(r"<think>.*?</think>", "", cleaned, flags=re.IGNORECASE | re.DOTALL).strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    cleaned = cleaned.strip()
    if cleaned and not cleaned.startswith("{"):
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end > start:
            cleaned = cleaned[start : end + 1]
    return cleaned


def _extract_groq_error_info(exc: Any) -> tuple[str, str]:
    """Extract (error_code, sanitized_message) from a Groq APIStatusError without leaking keys."""
    code = ""
    msg = ""
    body = getattr(exc, "body", None)
    if isinstance(body, dict):
        err_obj = body.get("error") if isinstance(body.get("error"), dict) else body
        code = str(err_obj.get("code") or "").strip().lower()
        msg = str(err_obj.get("message") or "").strip()
    if not msg:
        msg = str(getattr(exc, "message", "") or "").strip()
    # Redact anything that resembles an API key or bearer token
    msg = re.sub(r"gsk_[A-Za-z0-9_-]+", "[REDACTED]", msg)
    msg = re.sub(r"(?i)bearer\s+\S+", "Bearer [REDACTED]", msg)
    msg = re.sub(r"\s+", " ", msg).strip()
    if len(msg) > 220:
        msg = msg[:217] + "..."
    return code, msg


class GroqServiceError(RuntimeError):
    """Structured Groq error carrying HTTP-friendly status and safe user-facing message."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class GroqService:
    def __init__(self, client: Any | None = None, model: str | None = None) -> None:
        self.model = _clean_model_name(model or settings.GROQ_MODEL)
        if client is not None:
            self.client = client
            return
        api_key = settings.GROQ_API_KEY.strip()
        if len(api_key) >= 2 and api_key[0] == api_key[-1] and api_key[0] in {"'", '"'}:
            api_key = api_key[1:-1].strip()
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
        use_json_object = True

        # Groq requires the word "json" in messages when response_format={"type": "json_object"}
        safe_system = (
            system_prompt
            if "json" in system_prompt.lower() or "json" in user_prompt.lower()
            else f"{system_prompt}\nRespond ONLY with a valid JSON object."
        )

        for attempt in range(max_retries):
            try:
                effective_user = (
                    f"{user_prompt}\n\nPrevious attempt failed validation: {retry_feedback}\n"
                    "Return ONLY the COMPLETE valid JSON object with every required field."
                    if retry_feedback
                    else user_prompt
                )
                request_kwargs: Dict[str, Any] = {
                    "model": self.model,
                    "messages": [
                        {"role": "system", "content": safe_system},
                        {"role": "user", "content": effective_user},
                    ],
                    "temperature": 0.2,
                    "max_completion_tokens": max_completion_tokens,
                }
                if use_json_object:
                    request_kwargs["response_format"] = {"type": "json_object"}

                completion = self.client.chat.completions.create(**request_kwargs)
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
                err_code, err_msg = _extract_groq_error_info(exc)
                err_low = f"{err_code} {err_msg}".lower()

                if status_code in (401, 403):
                    raise GroqServiceError(
                        "Unable to authenticate with Groq API. Please verify GROQ_API_KEY in Vercel environment variables.",
                        status_code=401,
                    ) from exc

                if status_code == 404 or "model_not_found" in err_low or "does not exist" in err_low:
                    raise GroqServiceError(
                        f"Configured GROQ_MODEL '{self.model}' is unavailable on this Groq account. Set GROQ_MODEL=openai/gpt-oss-120b in Vercel and redeploy.",
                        status_code=400,
                    ) from exc

                if "model_decommissioned" in err_low or "decommissioned" in err_low:
                    raise GroqServiceError(
                        f"Configured GROQ_MODEL '{self.model}' has been decommissioned by Groq. Set GROQ_MODEL=openai/gpt-oss-120b in Vercel and redeploy.",
                        status_code=400,
                    ) from exc

                # Groq returns HTTP 400 json_validate_failed when JSON mode fails strict validation
                # (common on reasoning models); retry cleanly without forcing response_format.
                if status_code == 400 and (
                    "json_validate_failed" in err_low
                    or "failed to validate json" in err_low
                    or "failed to generate json" in err_low
                    or "response_format" in err_low
                ):
                    use_json_object = False
                    retry_feedback = "Output must be strictly valid JSON matching the requested schema with no extra text."
                    last_error = GroqServiceError(
                        "Groq returned invalid JSON for this request. Please try again.",
                        status_code=502,
                    )
                    logger.warning(
                        "Groq JSON mode rejected (attempt %s/%s, code=%s) — retrying without response_format",
                        attempt + 1,
                        max_retries,
                        err_code or "unknown",
                    )
                    if attempt + 1 < max_retries:
                        continue
                    raise last_error from exc

                if status_code == 429:
                    last_error = GroqServiceError(
                        "Groq API rate limit reached. Please wait a moment and try again.",
                        status_code=429,
                    )
                elif status_code < 500:
                    if "context_length_exceeded" in err_low or "context length" in err_low or "reduce the length" in err_low:
                        raise GroqServiceError(
                            "The project brief or attached document is too large for the model context window. Shorten the text and try again.",
                            status_code=400,
                        ) from exc
                    logger.error(
                        "Groq client error (%s, code=%s, model=%s): %s",
                        status_code,
                        err_code or "unknown",
                        self.model,
                        err_msg,
                    )
                    detail_suffix = f" ({err_msg})" if err_msg else ""
                    raise GroqServiceError(
                        f"Groq API rejected the request for model '{self.model}'{detail_suffix}. Verify GROQ_MODEL and try again.",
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
