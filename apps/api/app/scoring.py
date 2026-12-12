from __future__ import annotations

from typing import Any


def extra_minutes(baseline_seconds: float, candidate_seconds: float) -> float:
    return max(0.0, (candidate_seconds - baseline_seconds) / 60.0)


def rank_routes(
    baseline: dict[str, Any],
    candidates: list[dict[str, Any]],
    extra_budget: float,
) -> dict[str, Any]:
    ranked: list[dict[str, Any]] = []
    for index, leg in enumerate(candidates):
        extra = extra_minutes(baseline["durationSeconds"], leg["durationSeconds"])
        feasible = extra <= extra_budget and leg["durationSeconds"] >= baseline["durationSeconds"]
        ranked.append(
            {
                "index": index,
                "leg": leg,
                "extraMinutes": round(extra, 1),
                "feasible": feasible,
                "score": (1.0 if feasible else 0.0) - extra / max(extra_budget, 1.0),
            }
        )
    ranked.sort(key=lambda item: item["score"], reverse=True)
    best = next((item for item in ranked if item["feasible"]), None)
    return {
        "baseline": baseline,
        "alternatives": ranked,
        "best": best,
    }
