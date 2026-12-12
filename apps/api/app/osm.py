"""OpenStreetMap adapters: Nominatim search and FOSSGIS OSRM walking routes.

Verified endpoints:
- https://nominatim.openstreetmap.org/search
- https://routing.openstreetmap.de/routed-foot/route/v1/foot/{lon},{lat};...
Usage: 1 request/second, identifying User-Agent, cache results.
"""

from __future__ import annotations

import asyncio
import time
from typing import Any

import httpx

USER_AGENT = "Pathways/0.1 (Grok Bot Hackathon Chiang Mai 2026)"
NOMINATIM_SEARCH = "https://nominatim.openstreetmap.org/search"
OSRM_FOOT = "https://routing.openstreetmap.de/routed-foot/route/v1/foot"

_lock = asyncio.Lock()
_last_request = 0.0
_cache: dict[str, Any] = {}


async def _throttle() -> None:
    global _last_request
    async with _lock:
        wait = 1.05 - (time.monotonic() - _last_request)
        if wait > 0:
            await asyncio.sleep(wait)
        _last_request = time.monotonic()


async def _get_json(url: str, params: dict[str, Any] | None = None) -> Any:
    cache_key = url + "?" + str(sorted((params or {}).items()))
    if cache_key in _cache:
        return _cache[cache_key]
    await _throttle()
    async with httpx.AsyncClient(timeout=20.0, headers={"User-Agent": USER_AGENT}) as client:
        response = await client.get(url, params=params)
    if response.status_code != 200:
        raise RuntimeError(f"osm_http_{response.status_code}")
    data = response.json()
    _cache[cache_key] = data
    return data


async def search_places(
    query: str,
    *,
    limit: int = 5,
    viewbox: str | None = None,
    bounded: bool = False,
) -> list[dict[str, Any]]:
    params: dict[str, Any] = {
        "q": query,
        "format": "jsonv2",
        "limit": max(1, min(limit, 8)),
        "addressdetails": 0,
    }
    if viewbox:
        params["viewbox"] = viewbox
        if bounded:
            params["bounded"] = 1
    results = await _get_json(NOMINATIM_SEARCH, params)
    places: list[dict[str, Any]] = []
    if not isinstance(results, list):
        return places
    for item in results:
        try:
            places.append(
                {
                    "id": f"{item.get('osm_type', 'place')}-{item.get('osm_id')}",
                    "name": item.get("name") or item.get("display_name"),
                    "displayName": item.get("display_name"),
                    "lat": float(item["lat"]),
                    "lng": float(item["lon"]),
                    "category": item.get("category") or item.get("type"),
                }
            )
        except (KeyError, TypeError, ValueError):
            continue
    return places


def _leg_from_osrm(route: dict[str, Any]) -> dict[str, Any]:
    coords = ((route.get("geometry") or {}).get("coordinates")) or []
    geometry = [{"lat": float(lat), "lng": float(lon)} for lon, lat in coords]
    return {
        "distanceMeters": float(route.get("distance") or 0),
        "durationSeconds": float(route.get("duration") or 0),
        "geometry": geometry,
    }


async def walking_route(
    points: list[tuple[float, float]],
    *,
    alternatives: bool = False,
) -> list[dict[str, Any]]:
    if len(points) < 2:
        raise ValueError("need at least two points")
    path = ";".join(f"{lng},{lat}" for lat, lng in points)
    url = f"{OSRM_FOOT}/{path}"
    params = {
        "overview": "full",
        "geometries": "geojson",
        "steps": "false",
        "alternatives": "true" if alternatives else "false",
    }
    body = await _get_json(url, params)
    if not isinstance(body, dict) or body.get("code") != "Ok":
        raise RuntimeError("osrm_no_route")
    routes = body.get("routes") or []
    return [_leg_from_osrm(route) for route in routes if isinstance(route, dict)]
