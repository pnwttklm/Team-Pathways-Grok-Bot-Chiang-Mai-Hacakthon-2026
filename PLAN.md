# Pathways: build plan (clock times, Asia/Bangkok, Sat 12 Dec 2026)

Companion to README.md, AGENTS.md and ORCHESTRATION.md. The event is live: start 11:20, **feature stop 14:05, hard code freeze 14:40, submission 15:00.** Three hours of build; do not assume extra time. Max 10 minutes debugging any blocker, then report and switch to the documented fallback. Anything unverified stays marked unverified; move on.

Gates: organiser permission for building from this plan (eligibility gate; all code created at the event). Poon approves in one message at 11:20: first public Vercel deploy and domain, and any paid embedding service (README D1, D2). Agents never deploy publicly or add paid services without it.

UI follows docs/design-ref.html (tokens and components in README.md and .cursor/rules/design.mdc). Never open the full HTML; use docs/design-ref.stripped.html.

## Schedule
| Clock | Pkg | Work | Parallel lanes (see ORCHESTRATION.md) |
|---|---|---|---|
| 11:20-11:45 | A | Provider spikes (checklist below), scaffold, deploy hello-world on the approved domain, **freeze contracts/ by 11:45** | Serial; Poon plus PM bot. Spikes may fan out to 2 agents |
| 11:45-12:20 | B | Wander: MapKit map, origin and destination, pedestrian baseline, one validated detour, route selection screen, active-walk shell, bottom nav | Web lane |
| 12:20-12:55 | C | Wonder: Exa evidence cache, Grok grounded answer, event controller and policy, labelled location replay, proactive nudge with source link, story sheet | API lane (starts 11:45, policy and adapters first), web lane joins at 12:20 |
| 12:55-13:15 | D | Camera: photo capture or upload, grounded Grok vision answer with evidence or uncertainty | Web plus API |
| 13:15-13:40 | E | Voice: FastAPI OpenAI-compatible streaming endpoint, ElevenLabs agent on Custom LLM, signed URL or token, captions, text fallback | API lane; web voice UI |
| 13:40-14:05 | F | Remember: save, reload, journal, memory map, semantic retrieval, return-visit recall | Convex lane runs from 11:45 (schema, index, embedding action); web F screens 13:40-14:05 |
| 14:05 | | **Feature stop.** Cut anything not working to its labelled fallback | |
| 14:05-14:40 | G | Integration on the phone, permission and error states, 44 px targets, mobile smoke test, timed demo rehearsals, fallback labels; **code freeze 14:40** | Single lane, Poon merges |
| 14:40-15:00 | | Submission: README accuracy (real commands, limits, unverified list), demo video or screens if allowed, pitch. No code changes | Teammate and PM bot |

Checkpoints (if behind, apply the fallback and keep moving): 11:45 contracts frozen and hello-world live; 12:20 B demo-able; 12:55 C demo-able; 13:15 D; 13:40 E done or on fallback; 14:05 F done or on fallback.
Cut order if time runs out: live camera, overlay, extra route modes (only Fast Track and Hidden Discoveries live), second detour stop, voice save command, place panel. Never cut the single end-to-end journey.

## Work packages
| ID | Task | Done when | Fallback |
|---|---|---|---|
| A | Provider readiness and contracts | Real minimal requests succeed or the fallback is documented for every provider, on the demo phone over HTTPS; contracts/ frozen | Per provider below |
| B | Wander | Real baseline and bounded alternative visible on the phone with distance and extra minutes; reroute needs user confirmation | Manual origin. Routing fails: ask organisers about another provider (needs Poon's approval) or discovery without live routing |
| C | Wonder | Accepted location event produces a sourced nudge; duplicate suppressed; mute and cooldown deterministic; replay labelled | Cached Exa evidence for a verified stop; if Exa fails, no nudge text without a source |
| D | Camera | User photo yields a grounded answer or explicit uncertainty | Upload a permitted photo instead of live camera |
| E | Voice | ElevenLabs conversation with Grok as custom LLM works end to end, or labelled fallback runs | Grok text plus ElevenLabs TTS, then text only |
| F | Remember | Convex save and reload verified; semantic retrieval returns a relevant owned memory; cross-user access denied | Labelled tag or place retrieval, never fake semantic |
| G | Polish | Permission and error paths, mobile smoke test, timed demo, README matches reality | Backup recording, labelled |

## Screens by package (from docs/design-ref.html)
| Pkg | Screens to build |
|---|---|
| A | Hello-world page on the Vercel domain using the theme tokens |
| B | Route selection (wander), active walk shell (walk), bottom nav, four route rows (two live, two disabled and labelled) |
| C | Proactive nudge on walk, story sheet text with source links, location-replay label, mute |
| D | Camera view and shutter, photo upload fallback, question chip |
| E | Voice UI: orb states, captions, text input (not in the ref; minimal, same tokens) |
| F | Save a moment, memory map and list, memory detail, return screen backed by real retrieval |
| G | Splash, toasts, permission, loading, empty and error states, fallback labels, 44 px targets |

Design lead tasks (parallel, no code conflicts): supply missing screens (voice, onboarding, states, source links), choose a web handwriting font, replace the ref's embedded images with original or permitted assets, confirm the light paper theme over the dark theme, run UAT against the ref.

## Fallback per provider
| Provider | If it fails | Say on screen and in the pitch |
|---|---|---|
| Apple MapKit JS | Check token domains first; then another routing provider (Poon approves) or discovery without live routing | "Routing unavailable; discovery only" |
| xAI Grok | Another model from GET /v1/models; bounded retry; cached answer only if labelled | "Cached answer" |
| Exa | Cached excerpts with URLs for the demo stop; otherwise no nudge text without a source | "No live source" |
| Embeddings and Convex vector | Tag or place retrieval | "Keyword retrieval, not semantic" |
| ElevenLabs custom LLM | After 10 minutes: Grok text plus ElevenLabs TTS, then text only | "Voice fallback" |
| Vercel Services (Beta, unverified in practice) | Two Vercel projects (Next.js plus FastAPI) with NEXT_PUBLIC_API_URL and CORS | none |
| Phone GPS indoors | Labelled location replay through the same event path | "Location replay" |
| Camera or mic denied | Photo upload and text input | none |

## Spike A checklist (11:20-11:45, report as a table)
For each item record PASS, FAIL or FALLBACK, what was run, the real result and time spent.
1. Approvals (Poon): organiser permission; public deploy; paid services (D1, D2).
2. Scaffold and Vercel: minimal Next.js page plus FastAPI /api/health in one Services project; deploy on the approved domain; open on the phone over HTTPS; record real commands in README.md. Check convex/ import from apps/web (D9). Fallback: two projects.
3. MapKit: Maps token with the Vercel domain(s) in the Websites list; map renders on the phone; walking directions for the chosen Old City endpoints; alternate routes; note the JS constant path for Walking.
4. xAI: GET /v1/models (never print the key); choose GROK_MODEL; one text call, one image call, one streaming chat completion; note latency.
5. Exa: one POST /search with highlights for the demo stop; save title, URL, excerpt; check the facts you will show.
6. Embeddings (D1): does the xAI key list an embedding model; else pick OpenAI text-embedding-3-small or Gemini embedding with Poon's approval; one call; record vector length; set Convex vector index dimensions to it.
7. Convex: dev deployment; write and read; vector insert and ctx.vectorSearch round trip in an action; auth choice (D6).
8. ElevenLabs: create the agent; Custom LLM pointing at a FastAPI stub on the public URL; one test turn; log the request path, auth header and body (D5); signed URL or token endpoint. Stop at 10 minutes and use the fallback. Optional 5-minute test of pointing directly at xAI (unverified; expect no Buzz context).
9. Phone permissions: camera, microphone, geolocation over HTTPS; denied states.
10. Contracts: freeze contracts/ (endpoint list, payload types, event and action enums, Convex table shapes) and tag it. Report the table plus open decisions for Poon.

## Demo script (4 minutes)
One phone mirrored, one continuous journey, no resets. Any replay or fallback is labelled on screen and said aloud. Say only what ran live or what is a labelled recording. No claim of measured impact. Source links visible. Endpoints and stop validated before the demo (D8); state no facts about the stop that are not in the sources shown.
| Time | Section | What happens | If a provider fails |
|---|---|---|---|
| 0:00-0:35 | Problem | Navigation optimises for arrival; curious walkers miss what is around them | n/a |
| 0:35-1:15 | Wander | Choose destination; real direct route and detour with extra minutes; user confirms the detour | "Routing unavailable"; show discovery only; never draw an unverified route |
| 1:15-2:35 | Wonder | Walk (or labelled replay); Buzz nudges unprompted with a source link; photograph a detail and ask; voice follow-up | Voice drops: labelled text or TTS fallback; photo fails: pre-chosen permitted photo |
| 2:35-3:15 | Remember | Save with a reflection (explicit confirm); reload; later conversation retrieves it | Vector search down: labelled keyword retrieval |
| 3:15-4:00 | Close | One architecture slide: Next.js PWA, FastAPI (Buzz, policy), Convex, Exa, ElevenLabs with Grok as custom LLM; what is real, what is fallback | Backup recording cued to the same journey |

Pre-demo checklist: phone charged on the HTTPS domain; permissions granted; GROK_MODEL and keys valid; stable production domain in the Maps token; replay file ready and labelled; backup recording ready; one tested fallback per provider; cooldown and mute tested; any seeded memory labelled as seeded.

## Reporting after each package
Pass or fail, commands run with real results, files changed, fallback in use, remaining work. Update README.md (setup commands, known limitations) as facts become known.
