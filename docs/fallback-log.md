# Fallback log

| Provider | Time (Asia/Bangkok) | Cause | Fallback | Label |
|---|---|---|---|---|
| Embeddings | 2026-12-12 11:29 | Poon has Grok and ElevenLabs only; no approved paid embedding provider | Tag or place retrieval | Keyword retrieval, not semantic |
| xAI Grok | 2026-12-12 11:36 | Key present as `xai`. GET `/v1/models` 200. Chat model `grok-4.20-0309-non-reasoning`: text 200 in 0.92 s, stream 200 with `[DONE]` in 0.77 s, image `/v1/responses` 200 in 1.09 s. No embedding model listed | none | none |
| Exa | 2026-12-12 11:36 | Key present as `exa_api_key`. POST `/search` still HTTP 402 `NO_MORE_CREDITS` | No nudge text without a source | No live source |
| ElevenLabs | 2026-12-12 11:38 | Key present as `eleven_labs`. Voices and TTS 200. Agent `Pathways Buzz` created with Custom LLM. Signed URL 200. Production LLM stub streamed Grok and ended with `[DONE]`. Full ElevenLabs conversation turn not run | TTS fallback available if a live turn fails | Voice fallback |
| Apple MapKit JS | 2026-12-12 11:29 | `NEXT_PUBLIC_MAPKIT_TOKEN` unset | Discovery without live routing if token stays missing | Routing unavailable; discovery only |
| Convex | 2026-12-12 11:29 | No Convex URL or login in this environment | Local journal later if Convex stays down | none |
