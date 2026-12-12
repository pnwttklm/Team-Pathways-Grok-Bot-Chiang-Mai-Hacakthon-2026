import json
import os
import time
from typing import Any, AsyncIterator, Literal

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

load_dotenv()
load_dotenv("../../.env")

# Accept the event .env aliases without renaming Poon's file.
_ALIASES = {
    "XAI_API_KEY": ("xai",),
    "EXA_API_KEY": ("exa_api_key",),
    "ELEVENLABS_API_KEY": ("eleven_labs",),
}
for canonical, aliases in _ALIASES.items():
    if not (os.getenv(canonical) or "").strip():
        for alias in aliases:
            value = os.getenv(alias)
            if value and value.strip():
                os.environ[canonical] = value.strip()
                break

app = FastAPI(title="Pathways API", version="0.1.0")

# Chosen in spike A from GET https://api.x.ai/v1/models on this key.
# Non-reasoning chat model; multi-agent IDs are rejected by /v1/chat/completions.
DEFAULT_GROK_MODEL = "grok-4.20-0309-non-reasoning"


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: Literal["pathways-api"]
    providers: dict[str, bool]


class VoiceSessionResponse(BaseModel):
    signedUrl: str | None = None
    conversationToken: str | None = None


def _configured(*names: str) -> bool:
    for name in names:
        value = os.getenv(name)
        if value and value.strip():
            return True
    return False


def _secret() -> str | None:
    value = os.getenv("ELEVENLABS_LLM_SHARED_SECRET")
    return value.strip() if value and value.strip() else None


def _grok_model() -> str:
    return (os.getenv("GROK_MODEL") or DEFAULT_GROK_MODEL).strip()


def _bearer_ok(authorization: str | None, xi_api_key: str | None) -> bool:
    expected = _secret()
    if not expected:
        return False
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        if token == expected:
            return True
    if xi_api_key and xi_api_key.strip() == expected:
        return True
    return False


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        service="pathways-api",
        providers={
            "xai": _configured("XAI_API_KEY", "xai"),
            "grok_model": True,
            "exa": _configured("EXA_API_KEY", "exa_api_key"),
            "elevenlabs": _configured("ELEVENLABS_API_KEY", "eleven_labs"),
            "elevenlabs_agent": _configured("ELEVENLABS_AGENT_ID"),
            "convex": _configured("CONVEX_URL") or _configured("NEXT_PUBLIC_CONVEX_URL"),
            "mapkit": _configured("NEXT_PUBLIC_MAPKIT_TOKEN"),
            "embeddings": _configured("EMBEDDING_API_KEY"),
            "llm_shared_secret": _configured("ELEVENLABS_LLM_SHARED_SECRET"),
        },
    )


@app.post("/api/voice/session", response_model=VoiceSessionResponse)
async def voice_session() -> VoiceSessionResponse:
    api_key = os.getenv("ELEVENLABS_API_KEY")
    agent_id = os.getenv("ELEVENLABS_AGENT_ID")
    if not api_key or not agent_id:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "voice_unavailable",
                "message": "Voice fallback: ElevenLabs agent is not configured.",
                "retryable": False,
            },
        )
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(
            "https://api.elevenlabs.io/v1/convai/conversation/get-signed-url",
            params={"agent_id": agent_id},
            headers={"xi-api-key": api_key},
        )
    if response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail={
                "code": "voice_session_failed",
                "message": "Voice fallback: could not create a signed URL.",
                "retryable": True,
            },
        )
    signed = response.json().get("signed_url")
    return VoiceSessionResponse(signedUrl=signed)


async def _fallback_stream(model: str, text: str) -> AsyncIterator[str]:
    chunk = {
        "id": "chatcmpl-fallback",
        "object": "chat.completion.chunk",
        "created": int(time.time()),
        "model": model,
        "choices": [
            {
                "index": 0,
                "delta": {"role": "assistant", "content": text},
                "finish_reason": None,
            }
        ],
    }
    yield f"data: {json.dumps(chunk)}\n\n"
    done = {
        "id": "chatcmpl-fallback",
        "object": "chat.completion.chunk",
        "created": int(time.time()),
        "model": model,
        "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}],
    }
    yield f"data: {json.dumps(done)}\n\n"
    yield "data: [DONE]\n\n"


async def _proxy_grok_stream(payload: dict[str, Any]) -> AsyncIterator[str]:
    api_key = os.getenv("XAI_API_KEY")
    model = payload.get("model") or _grok_model()
    if not api_key:
        async for line in _fallback_stream(
            str(model),
            "Voice fallback. Grok is not configured, so this is a labelled text reply. ",
        ):
            yield line
        return

    body = dict(payload)
    body["model"] = _grok_model()
    body["stream"] = True
    timeout = httpx.Timeout(40.0, connect=10.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        async with client.stream(
            "POST",
            "https://api.x.ai/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json=body,
        ) as response:
            if response.status_code != 200:
                async for line in _fallback_stream(
                    _grok_model(),
                    "Cached answer unavailable. Grok returned an error. ",
                ):
                    yield line
                return
            async for line in response.aiter_lines():
                if line:
                    yield f"{line}\n\n" if not line.endswith("\n") else line


@app.post("/api/llm/v1/chat/completions")
@app.post("/api/llm/chat/completions")
@app.post("/api/v1/chat/completions")
async def llm_chat_completions(
    request: Request,
    authorization: str | None = Header(default=None),
    xi_api_key: str | None = Header(default=None, alias="xi-api-key"),
) -> StreamingResponse:
    started = time.time()
    if not _secret():
        raise HTTPException(
            status_code=503,
            detail={
                "code": "llm_secret_missing",
                "message": "Custom LLM shared secret is not configured.",
                "retryable": False,
            },
        )
    if not _bearer_ok(authorization, xi_api_key):
        raise HTTPException(
            status_code=401,
            detail={
                "code": "unauthorized",
                "message": "Missing or invalid custom LLM secret.",
                "retryable": False,
            },
        )
    payload = await request.json()
    # Spike A: log path and header names only.
    print(
        json.dumps(
            {
                "action": "llm_chat_completions",
                "path": request.url.path,
                "auth_header": "authorization" if authorization else None,
                "xi_api_key_present": bool(xi_api_key),
                "header_names": sorted(request.headers.keys()),
                "body_keys": sorted(payload.keys()) if isinstance(payload, dict) else [],
            }
        )
    )

    async def event_stream() -> AsyncIterator[str]:
        async for chunk in _proxy_grok_stream(payload if isinstance(payload, dict) else {}):
            yield chunk
        print(
            json.dumps(
                {
                    "action": "llm_chat_completions_done",
                    "latency_ms": int((time.time() - started) * 1000),
                }
            )
        )

    return StreamingResponse(event_stream(), media_type="text/event-stream")
