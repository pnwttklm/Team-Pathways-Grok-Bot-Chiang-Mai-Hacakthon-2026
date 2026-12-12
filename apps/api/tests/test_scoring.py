from app.scoring import rank_routes


def test_rejects_over_budget():
    baseline = {"distanceMeters": 1000, "durationSeconds": 800, "geometry": []}
    slow = {"distanceMeters": 1800, "durationSeconds": 800 + 20 * 60, "geometry": []}
    result = rank_routes(baseline, [slow], extra_budget=12)
    assert result["best"] is None
    assert result["alternatives"][0]["feasible"] is False


def test_accepts_within_budget():
    baseline = {"distanceMeters": 1000, "durationSeconds": 800, "geometry": []}
    detour = {"distanceMeters": 1400, "durationSeconds": 800 + 8 * 60, "geometry": []}
    result = rank_routes(baseline, [detour], extra_budget=12)
    assert result["best"] is not None
    assert result["best"]["extraMinutes"] == 8.0
