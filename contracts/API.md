# Pathways API contracts (frozen at spike A)

Same-origin `/api/*` on the Vercel domain. FastAPI receives the original path, including `/api`.

Keys stay server-side. Responses never include provider secrets.

## Shared error shape

```json
{
  "error": {
    "code": "string",
    "message": "string",
    "retryable": false
  }
}
```

## Endpoints

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/api/health` | none | Readiness only. `providers` is booleans, never values. |
| POST | `/api/places/search` | none | Nominatim place search. User-Agent set by FastAPI. |
| POST | `/api/routes/plan` | none | OSM walking baseline plus one detour if within extra minutes. |
| POST | `/api/routes/score` | journey or later D6 | Rank baseline vs detour. |
| POST | `/api/journeys` | D6 | Returns `journeyId`. |
| POST | `/api/events` | D6 | Deterministic policy. Idempotent on `eventId`. |
| POST | `/api/wonder` | D6 | Grounded answer. Optional priorAnswer carries up to 3000 characters of previous context. Optional memoryId recalls one owned entry in that journey without web search. Image cap 2 MB after compression. |
| POST | `/api/voice/session` | D6 | Signed URL or conversation token. |
| POST | `/api/llm/v1/chat/completions` | ElevenLabs shared secret | OpenAI Chat Completions SSE. Ends with `data: [DONE]`. Exact ElevenLabs suffix TBD (D5); this is the spike A alias. |
| POST | `/api/memories` | D6 | Explicit save only. May move to Convex (D6). |
| GET | `/api/memories` | D6 | Owner-scoped list or keyword retrieval. |
| DELETE | `/api/memories/{id}` | D6 | Owner-scoped delete. |

## Buzz actions

`silent` | `nudge` | `explain` | `suggest_reroute` | `connect_memory`

## Event types

`gps` | `replay` | `user_question` | `mute` | `unmute`

Replay events must be labelled in the UI as `Location replay`.

## Memory fallback

If no embedding provider is approved, retrieval is labelled `Keyword retrieval, not semantic`. No vector index until a model and dimension are chosen.

## Frozen decisions at A

- D1: no paid embedding provider. Keyword / place retrieval.
- D3: Vercel Services, two projects if Services setup exceeds 10 minutes.
- D6: TBD. Browser identity not implemented in hello-world.
- D7: `GROK_MODEL` from `GET https://api.x.ai/v1/models` once `XAI_API_KEY` is present.
