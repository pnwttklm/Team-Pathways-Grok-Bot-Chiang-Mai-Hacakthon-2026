from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Any

import httpx

DEFAULT_GROK_MODEL = "grok-4.20-0309-non-reasoning"


def grok_model() -> str:
    return (os.getenv("GROK_MODEL") or DEFAULT_GROK_MODEL).strip()


def xai_key() -> str | None:
    value = os.getenv("XAI_API_KEY")
    return value.strip() if value and value.strip() else None


def exa_key() -> str | None:
    value = os.getenv("EXA_API_KEY")
    return value.strip() if value and value.strip() else None


async def exa_search(query: str, limit: int = 3) -> dict[str, Any]:
    key = exa_key()
    if not key:
        return {"ok": False, "label": "No live source", "sources": [], "error": "missing_key"}
    payload = {
        "query": query,
        "type": "auto",
        "numResults": limit,
        "contents": {"highlights": True},
    }
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                "https://api.exa.ai/search",
                headers={"x-api-key": key, "Content-Type": "application/json"},
                json=payload,
            )
    except httpx.HTTPError:
        return {"ok": False, "label": "No live source", "sources": [], "error": "exa_unreachable"}
    if response.status_code != 200:
        return {
            "ok": False,
            "label": "No live source",
            "sources": [],
            "error": f"exa_http_{response.status_code}",
        }
    sources = []
    retrieved = datetime.now(timezone.utc).isoformat()
    for index, item in enumerate(response.json().get("results") or []):
        highlights = item.get("highlights") or []
        excerpt = " ".join(highlights)[:500] if highlights else (item.get("text") or "")[:500]
        url = item.get("url")
        if not isinstance(url, str) or not url.startswith(("https://", "http://")):
            continue
        sources.append(
            {
                "id": f"exa-{index}-{abs(hash(url)) % 10_000_000}",
                "title": item.get("title") or url,
                "url": url,
                "excerpt": excerpt,
                "retrievedAt": retrieved,
            }
        )
    return {"ok": True, "label": None, "sources": sources, "error": None}


def _text_from_chat(body: dict[str, Any]) -> str:
    choices = body.get("choices") or []
    if not choices:
        return ""
    message = choices[0].get("message") or {}
    content = message.get("content")
    return content.strip() if isinstance(content, str) else ""


def _text_from_responses(body: dict[str, Any]) -> str:
    chunks: list[str] = []
    for item in body.get("output") or []:
        for part in item.get("content") or []:
            text = part.get("text")
            if isinstance(text, str) and text.strip():
                chunks.append(text.strip())
    return "\n".join(chunks)


async def grok_text(system: str, user: str) -> dict[str, Any]:
    key = xai_key()
    if not key:
        return {"ok": False, "text": "", "error": "xai_missing"}
    payload = {
        "model": grok_model(),
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "stream": False,
    }
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                "https://api.x.ai/v1/chat/completions",
                headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                json=payload,
            )
    except httpx.HTTPError:
        return {"ok": False, "text": "", "error": "xai_unreachable"}
    if response.status_code != 200:
        return {"ok": False, "text": "", "error": f"xai_http_{response.status_code}"}
    return {"ok": True, "text": _text_from_chat(response.json()), "error": None}


async def grok_vision(system: str, question: str, image_data_url: str) -> dict[str, Any]:
    key = xai_key()
    if not key:
        return {"ok": False, "text": "", "error": "xai_missing"}
    payload = {
        "model": grok_model(),
        "input": [
            {"role": "system", "content": system},
            {
                "role": "user",
                "content": [
                    {"type": "input_image", "image_url": image_data_url},
                    {"type": "input_text", "text": question},
                ],
            },
        ],
    }
    try:
        async with httpx.AsyncClient(timeout=40.0) as client:
            response = await client.post(
                "https://api.x.ai/v1/responses",
                headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                json=payload,
            )
    except httpx.HTTPError:
        return {"ok": False, "text": "", "error": "xai_unreachable"}
    if response.status_code != 200:
        return {"ok": False, "text": "", "error": f"xai_http_{response.status_code}"}
    return {"ok": True, "text": _text_from_responses(response.json()), "error": None}
