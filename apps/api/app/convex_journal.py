from __future__ import annotations

import json
import os
from typing import Any

import httpx


def enabled() -> bool:
    return bool((os.getenv("CONVEX_URL") or "").strip() and (os.getenv("PATHWAYS_CONVEX_GATE") or "").strip())


def _call(kind: str, path: str, args: dict[str, Any]) -> Any | None:
    base = (os.getenv("CONVEX_URL") or "").strip().rstrip("/")
    gate = (os.getenv("PATHWAYS_CONVEX_GATE") or "").strip()
    if not base or not gate:
        return None
    try:
        response = httpx.post(
            f"{base}/api/{kind}",
            json={"path": path, "args": {**args, "gate": gate}, "format": "json"},
            timeout=8.0,
        )
    except httpx.HTTPError:
        return None
    if response.status_code != 200:
        return None
    body = response.json()
    if body.get("status") != "success":
        return None
    return body.get("value")


def save(record: dict[str, Any]) -> bool:
    value = _call(
        "mutation",
        "memories:save",
        {
            "id": record["id"],
            "ownerId": record["ownerId"],
            "journeyId": record["journeyId"],
            "placeId": record["placeId"],
            "placeName": record.get("placeName") or record["placeId"],
            "observedFact": record.get("observedFact") or "",
            "reflection": record.get("reflection") or "",
            "evidenceIds": record.get("evidenceIds") or [],
            "location": record.get("location"),
            "savedAt": record.get("savedAt") or "",
        },
    )
    return value == record["id"]


def search(owner_id: str, query: str) -> list[dict[str, Any]] | None:
    value = _call("query", "memories:list", {"ownerId": owner_id, "query": query})
    if not isinstance(value, list):
        return None
    return value


def put_journey(journey: dict[str, Any]) -> bool:
    encoded = json.dumps(journey)
    value = _call(
        "mutation",
        "journeys:put",
        {"id": journey["id"], "ownerId": journey["ownerId"], "payload": encoded},
    )
    return value == journey["id"]


def get_journey(journey_id: str) -> dict[str, Any] | None:
    value = _call("query", "journeys:get", {"id": journey_id})
    if not isinstance(value, str) or not value:
        return None
    try:
        loaded = json.loads(value)
    except json.JSONDecodeError:
        return None
    return loaded if isinstance(loaded, dict) else None


def put_event(event_id: str, payload: dict[str, Any]) -> bool:
    return _call("mutation", "journeys:putEvent", {"eventId": event_id, "payload": json.dumps(payload)}) == event_id


def get_event(event_id: str) -> dict[str, Any] | None:
    value = _call("query", "journeys:getEvent", {"eventId": event_id})
    if not isinstance(value, str) or not value:
        return None
    try:
        loaded = json.loads(value)
    except json.JSONDecodeError:
        return None
    return loaded if isinstance(loaded, dict) else None


def remove(owner_id: str, memory_id: str) -> bool | None:
    value = _call("mutation", "memories:remove", {"ownerId": owner_id, "id": memory_id})
    if not isinstance(value, bool):
        return None
    return value
