# Fallback log

| Provider | Time (Asia/Bangkok) | Cause | Fallback | Label |
|---|---|---|---|---|
| Embeddings | 2026-12-12 11:29 | Poon has Grok and ElevenLabs only; no approved paid embedding provider | Tag or place retrieval | Keyword retrieval, not semantic |
| xAI Grok | 2026-12-12 11:36 | Key present as `xai`. GET `/v1/models` 200. Chat model `grok-4.20-0309-non-reasoning`: text 200 in 0.92 s, stream 200 with `[DONE]` in 0.77 s, image `/v1/responses` 200 in 1.09 s. No embedding model listed | none | none |
| Exa | 2026-12-12 12:15 | Credits restored. Search for Trailhead Café returned 200 and `https://www.trailhead.co.th/cafe-3/` | If a later search fails: no nudge text without a source | No live source |
| ElevenLabs | 2026-12-12 11:38 | Key present as `eleven_labs`. Voices and TTS 200. Agent `Pathways Buzz` created with Custom LLM. Signed URL 200. Production LLM stub streamed Grok and ended with `[DONE]`. Full ElevenLabs conversation turn not run | TTS fallback available if a live turn fails | Voice fallback |
| Apple MapKit JS | 2026-12-12 11:43 | Poon: free MapKit does not work for this demo | Replaced by OpenStreetMap, Nominatim, and FOSSGIS walking routes | none |
| OpenStreetMap | 2026-12-12 11:48 | Live Nominatim search and FOSSGIS `routed-foot` walking route for the demo pair: Fast Track 1770 m / 1418 s; Hidden Discoveries via Trailhead Café +14.5 min | If routing fails: discovery only | Routing unavailable; discovery only |
| Map tiles | 2026-12-12 11:52 | Standard `tile.openstreetmap.org` raster replaced at Poon's request | OpenFreeMap Liberty vector style, OSM data, no API key | OpenFreeMap © OpenMapTiles Data from OpenStreetMap |
| Exa | 2026-12-12 11:43 | Repeat POST `/search` still HTTP 402 credits exhausted | No nudge text without a source | No live source |
| Convex | 2026-12-12 11:48 | No Convex deployment in this environment | Server journal keyed by device id, plus browser backup | Local journal; Convex unavailable |
| ElevenLabs | 2026-12-12 14:05 | Corrected the custom LLM base after the callback returned 404 on a doubled path. Authenticated production callback returned 200 and a spoken fixture received a relevant agent reply | Read aloud with the configured Buzz voice, then text | Voice fallback |
| Walking route | 2026-12-12 14:06 | Simulated a routing failure in the production browser rehearsal. The user selected the previously verified Trailhead route and received its sourced nudge | Recorded route for the two default endpoints | Recorded café walk · 12 Dec 2026 |
