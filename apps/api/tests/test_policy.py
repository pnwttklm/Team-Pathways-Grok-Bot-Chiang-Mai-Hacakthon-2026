from datetime import datetime, timedelta, timezone

from app.policy import decide_event, haversine_m


def _journey(**overrides):
    base = {
        "id": "j1",
        "muted": False,
        "pois": [
            {
                "id": "poi-1",
                "lat": 18.7882,
                "lng": 98.9814,
                "evidenceIds": ["exa-1"],
            }
        ],
        "nudgedPoiIds": [],
    }
    base.update(overrides)
    return base


def _event(**overrides):
    now = datetime.now(timezone.utc)
    base = {
        "journeyId": "j1",
        "eventId": "e1",
        "type": "gps",
        "location": {"lat": 18.7882, "lng": 98.9814},
        "accuracyMeters": 12,
        "timestamp": now.isoformat(),
    }
    base.update(overrides)
    return base


def test_nudge_once_then_dedup():
    journey = _journey()
    first = decide_event(journey, _event())
    assert first["action"] == "nudge"
    journey["lastGpsAt"] = (datetime.now(timezone.utc) - timedelta(seconds=20)).isoformat()
    second = decide_event(journey, _event(eventId="e2"))
    assert second["action"] == "silent"
    assert second["reason"] == "already_nudged"


def test_mute_blocks_unsolicited():
    journey = _journey(muted=True)
    result = decide_event(journey, _event())
    assert result["action"] == "silent"
    assert result["reason"] == "muted"


def test_low_accuracy_ignored():
    journey = _journey()
    result = decide_event(journey, _event(accuracyMeters=80))
    assert result["reason"] == "low_accuracy"


def test_no_source_no_nudge():
    journey = _journey(pois=[{"id": "poi-1", "lat": 18.7882, "lng": 98.9814, "evidenceIds": []}])
    result = decide_event(journey, _event())
    assert result["action"] == "silent"


def test_stale_event():
    journey = _journey()
    old = (datetime.now(timezone.utc) - timedelta(minutes=10)).isoformat()
    result = decide_event(journey, _event(timestamp=old))
    assert result.get("error") == "stale_event"


def test_haversine_zero():
    point = {"lat": 18.78, "lng": 98.98}
    assert haversine_m(point, point) < 0.01
