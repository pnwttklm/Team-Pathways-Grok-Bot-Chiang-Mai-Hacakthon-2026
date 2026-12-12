from __future__ import annotations

import json
import os
import threading
import uuid
from pathlib import Path
from typing import Any

_lock = threading.Lock()
_journeys: dict[str, dict[str, Any]] = {}
_events: dict[str, dict[str, Any]] = {}
_memories: dict[str, list[dict[str, Any]]] = {}

_MEMORY_FILE = Path(os.getenv("PATHWAYS_MEMORY_FILE") or "/tmp/pathways-memories.json")


def _load_memories() -> None:
    if not _MEMORY_FILE.exists():
        return
    try:
        data = json.loads(_MEMORY_FILE.read_text())
    except (OSError, json.JSONDecodeError):
        return
    if isinstance(data, dict):
        for owner, rows in data.items():
            if isinstance(rows, list):
                _memories[owner] = rows


def _save_memories() -> None:
    try:
        _MEMORY_FILE.write_text(json.dumps(_memories))
    except OSError:
        pass


_load_memories()


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


def put_journey(journey: dict[str, Any]) -> None:
    with _lock:
        _journeys[journey["id"]] = journey


def get_journey(journey_id: str) -> dict[str, Any] | None:
    with _lock:
        journey = _journeys.get(journey_id)
        return dict(journey) if journey else None


def update_journey(journey_id: str, journey: dict[str, Any]) -> None:
    with _lock:
        _journeys[journey_id] = journey


def get_event(event_id: str) -> dict[str, Any] | None:
    with _lock:
        existing = _events.get(event_id)
        return dict(existing) if existing else None


def remember_event(event_id: str, response: dict[str, Any]) -> None:
    with _lock:
        _events[event_id] = response


def list_memories(owner_id: str) -> list[dict[str, Any]]:
    with _lock:
        return [dict(row) for row in _memories.get(owner_id, [])]


def save_memory(owner_id: str, record: dict[str, Any]) -> dict[str, Any]:
    with _lock:
        rows = _memories.setdefault(owner_id, [])
        rows.append(record)
        _save_memories()
        return dict(record)


def delete_memory(owner_id: str, memory_id: str) -> bool:
    with _lock:
        rows = _memories.get(owner_id, [])
        kept = [row for row in rows if row.get("id") != memory_id]
        if len(kept) == len(rows):
            return False
        _memories[owner_id] = kept
        _save_memories()
        return True


def keyword_search(owner_id: str, query: str) -> list[dict[str, Any]]:
    needle = query.strip().lower()
    rows = list_memories(owner_id)
    if not needle:
        return rows
    matched = []
    for row in rows:
        blob = " ".join(
            str(row.get(key) or "")
            for key in ("placeName", "placeId", "observedFact", "reflection")
        ).lower()
        if needle in blob:
            matched.append(row)
    return matched
