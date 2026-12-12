from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Any

ACCURACY_LIMIT_M = 50.0
THROTTLE_SECONDS = 10.0
TRIGGER_METERS = 100.0
COOLDOWN_SECONDS = 120.0
STALE_SECONDS = 120.0


def haversine_m(a: dict[str, float], b: dict[str, float]) -> float:
    radius = 6371000.0
    lat1, lon1 = math.radians(a["lat"]), math.radians(a["lng"])
    lat2, lon2 = math.radians(b["lat"]), math.radians(b["lng"])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2 * radius * math.asin(min(1.0, math.sqrt(h)))


def parse_timestamp(value: str) -> datetime:
    text = value.replace("Z", "+00:00")
    parsed = datetime.fromisoformat(text)
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed


def decide_event(journey: dict[str, Any], event: dict[str, Any], now: datetime | None = None) -> dict[str, Any]:
    now = now or datetime.now(timezone.utc)
    event_type = event["type"]
    if event_type == "mute":
        journey["muted"] = True
        return _silent("muted")
    if event_type == "unmute":
        journey["muted"] = False
        return _silent("unmuted")

    try:
        stamped = parse_timestamp(event["timestamp"])
    except ValueError:
        return {"error": "stale_event", "action": _silent("invalid_timestamp")}

    age = abs((now - stamped).total_seconds())
    if age > STALE_SECONDS:
        return {"error": "stale_event", "action": _silent("stale")}

    if event_type != "user_question" and event.get("accuracyMeters", 0) > ACCURACY_LIMIT_M:
        return _silent("low_accuracy")

    last_gps = journey.get("lastGpsAt")
    if event_type in {"gps", "replay"} and last_gps:
        elapsed = (now - parse_timestamp(last_gps)).total_seconds()
        if elapsed < THROTTLE_SECONDS:
            return _silent("throttled")

    if event_type in {"gps", "replay"}:
        journey["lastGpsAt"] = now.isoformat()

    if journey.get("muted") and event_type != "user_question":
        return _silent("muted")

    if event_type == "user_question":
        return {
            "action": "explain",
            "text": "",
            "poiId": None,
            "evidenceIds": [],
            "reason": "user_question",
        }

    nearby = _nearest_sourced_poi(journey, event["location"])
    if not nearby:
        return _silent("no_sourced_poi")

    poi, distance = nearby
    nudged = set(journey.get("nudgedPoiIds") or [])
    if poi["id"] in nudged:
        return _silent("already_nudged")

    last_nudge = journey.get("lastNudgeAt")
    if last_nudge and (now - parse_timestamp(last_nudge)).total_seconds() < COOLDOWN_SECONDS:
        return _silent("cooldown")

    evidence_ids = list(poi.get("evidenceIds") or [])
    if not evidence_ids:
        return _silent("no_source")

    journey["nudgedPoiIds"] = list(nudged | {poi["id"]})
    journey["lastNudgeAt"] = now.isoformat()
    meters = int(round(distance))
    return {
        "action": "nudge",
        "text": f"Something worth noticing — about {meters} m away. Look first, then I can share what the sources say.",
        "poiId": poi["id"],
        "evidenceIds": evidence_ids,
        "reason": "poi_within_100m",
    }


def _nearest_sourced_poi(
    journey: dict[str, Any], location: dict[str, float]
) -> tuple[dict[str, Any], float] | None:
    best: tuple[dict[str, Any], float] | None = None
    for poi in journey.get("pois") or []:
        if not poi.get("evidenceIds"):
            continue
        distance = haversine_m(location, {"lat": poi["lat"], "lng": poi["lng"]})
        if distance <= TRIGGER_METERS and (best is None or distance < best[1]):
            best = (poi, distance)
    return best


def _silent(reason: str) -> dict[str, Any]:
    return {
        "action": "silent",
        "text": "",
        "poiId": None,
        "evidenceIds": [],
        "reason": reason,
    }
