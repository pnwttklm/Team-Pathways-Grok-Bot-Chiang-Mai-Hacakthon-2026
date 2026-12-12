# Pathways: orchestration playbook (Poon, sole developer)

Times are Asia/Bangkok, Sat 12 Dec 2026: start 11:20, feature stop 14:05, code freeze 14:40, submission 15:00. Read with AGENTS.md (rules), PLAN.md (schedule, checks) and README.md (decisions). Build-agent rule: minimise dependencies and parallel conflicting edits. So: few agents, strict file ownership, small PRs, Poon merges.

## 1. Lanes and file ownership
One agent per lane, one branch per lane (branch names lane/web, lane/api, lane/convex, lane/contracts), small PRs into main. An agent edits only its own paths; if it needs a change elsewhere it stops and writes the request in its report.
| Lane | Owns (only these paths) | Notes |
|---|---|---|
| Lead (Poon, or Poon-directed main agent) | contracts/, vercel.json, root config, AGENTS.md, README.md, PLAN.md, .cursor/, docs/ | contracts/ holds API.md (endpoints, payloads, errors), types.ts, models.py (Pydantic), action and event enums, Convex table shapes. Frozen 11:45; changes after that need Poon and go through one PR touching both sides |
| Web | apps/web/ | Next.js, MapKit, screens from the design ref, ElevenLabs React SDK, Convex client |
| API | apps/api/ | FastAPI: policy, scoring, Buzz orchestrator, adapters, LLM endpoint for ElevenLabs |
| Convex | convex/ | Schema, auth, vector index, embedding action, journal functions |
Rules: nobody edits generated files (convex/_generated); lockfiles and dependency files are changed only by their lane's owner; secrets and .env are never touched by agents.

## 2. What runs in parallel
- Serial: A (11:20-11:45) spikes, scaffold, deploy hello-world, freeze contracts/. Spikes can use at most 2 agents (for example MapKit plus Convex, versus xAI plus Exa plus ElevenLabs stub) because they write disjoint scratch files.
- After 11:45, three lanes in parallel: Web (B 11:45-12:20, then D camera UI, E voice UI), API (C policy, adapters, Exa and Grok first; then D vision endpoint, E LLM endpoint), Convex (F schema, auth, embedding action, vector search, ready before 13:40). They meet only through contracts/.
- Serial after: E voice integration needs API and Web both merged; F web screens need Convex merged; G integration (14:05-14:40) is a single lane, Poon merging.
- Cap: 2-3 concurrent coding agents. Merge order each hour: contracts, convex, api, web.

## 3. Using Grok Build and Cursor agents
Verified in the Grok Build docs (docs.grok.com/build): Cloud Agents run in isolated VMs with the repo cloned, work on a separate branch and push it for handoff; a Grok Build account admin must connect source control first; they can be started from desktop, web, iOS, Slack (@Build) or GitHub (@cursor) and run in parallel; their environment is configured by snapshot, agent-led setup or a Dockerfile under .cursor/env. The Agents Window offers worktrees (one isolated checkout per agent; .cursor/worktrees.json can run setup commands such as installing dependencies and copying an env file) and subagents (foreground or background, project definitions in .cursor/agents/). Project rules in .cursor/rules/*.mdc work in the Agents Window; the terminal UI ignores .mdc and reads AGENTS.md, so AGENTS.md carries the essentials.
Unverified: cloud agent concurrency limits and cost, how secrets are supplied to a cloud environment, whether a cloud agent can reach your Vercel preview or Convex dev deployment. Decide between local worktrees (simplest, uses your .env; recommended) and cloud agents (no local machine needed; needs secrets in their environment, so use throwaway or scoped keys and tell Poon first). Never put production secrets in a cloud agent environment.

## 4. Prompt templates (paste; replace <...>)
Common header for every lane prompt:
You are the <lane> lane for Pathways. Read AGENTS.md, .cursor/rules, PLAN.md, README.md and contracts/ first. For UI, follow README.md Design system and docs/design-ref.stripped.html (never open the full HTML). Edit only <owned paths>. Work on branch <lane/...>. Do not touch .env or secrets, do not deploy, do not add paid services. 10-minute debug cap, then stop and report with a fallback. Run lint, typecheck and the relevant tests and report actual results and commands; never claim a test passed that you did not run. End with: package, pass or fail, files changed, fallback in use, remaining work.

- A Spikes (agent per group): "Run the spike checklist items <list> from PLAN.md. Create only scratch files under spikes/<name>/. Report PASS, FAIL or FALLBACK with the real result, latency and the exact commands. Do not print keys. Propose contract fields you needed."
- A Scaffold (Lead): "Scaffold apps/web (Next.js, TypeScript, Tailwind with theme tokens from README.md), apps/api (FastAPI with /api/health) and vercel.json per README Hosting. Record the real commands in README Setup. Do not overwrite AGENTS.md. Done when: both respond on localhost, lint and typecheck pass."
- B Wander (web): "Build route selection, active-walk shell and bottom nav from the design ref using MapKit JS. Real directions only; baseline plus one detour with extra minutes; user confirms reroute; four modes shown, two live. Done when: works on the phone over HTTPS, denied-GPS manual origin works, loading and error states exist."
- B Score (api): "Implement POST /api/routes/score per contracts/ with deterministic scoring and unit tests. Done when: pytest for scoring passes (report output)."
- C Wonder (api): "Implement event controller policy (accuracy, throttle, 100 m trigger, cooldown, per-POI once, mute, dedup), Exa adapter with cached excerpts and source URLs, Grok adapter, Buzz orchestrator with structured actions. Done when: policy unit tests pass and a replayed event returns a sourced nudge once."
- C Wonder (web): "Add location replay (labelled), nudge UI with source link and Maybe later, story sheet, mute. Done when: replay triggers one nudge; duplicate does nothing."
- D Camera (web plus api): "Photo capture or upload, compress to the cap, POST /api/wonder with image; show answer with sources or uncertainty. Done when: one real photo gives a grounded answer or an explicit uncertainty."
- E Voice (api, then web): "Implement the OpenAI-compatible streaming endpoint for ElevenLabs (SSE, ends with [DONE], shared-secret check) that injects Buzz context and calls Grok; then the signed URL or token route; web voice UI with captions and text fallback. 10-minute cap on the custom LLM, then the labelled fallback. Done when: one voice turn reaches Grok through FastAPI, or the fallback is live and labelled."
- F Remember (convex, then web): "Schema, auth, vector index with dimensions equal to the model chosen in spike A, embedding action, save, list, search, delete; owner derived from identity. Then save, memory map, detail and return screens. Done when: save, reload and semantic retrieval work; cross-user access denied (tests reported)."
- G Polish (Lead, single lane): "Fix integration bugs only. No features. 44 px targets, permission and error states, fallback labels, mobile smoke test, README accuracy."

## 5. Grok Bot as PM (main bot, plus optional teammate bot)
Main bot (PM) duties, all read-only or draft-only unless Poon approves an action:
- Check-ins: one-off exact reminders at 11:45, 12:20, 12:55, 13:15, 13:40, 14:05, 14:40, 15:00 (Asia/Bangkok), each asking for status against PLAN.md checkpoints and prompting a fallback decision if behind. Routines are cron-based with a 5-minute minimum interval; the weekday default does not apply because the event is on a Saturday and the dates are explicit. Setting them up is a routine change Poon may be asked to confirm.
- Spike triage: verify provider docs, read spike reports, keep a running fallback log (provider, time, cause, fallback, label shown) in docs/fallback-log.md via the lead lane.
- PR review against acceptance tests (README) and AGENTS.md rules (no secrets, no fabricated results, labelled fixtures, ownership respected). Needs a connected GitHub connector; unverified whether it is connected for this repo. A GitHub PR routine trigger exists for pr-opened and CI events if wanted.
- Pitch: rehearse the 4-minute script from PLAN.md, check every claim is backed by something that ran, prepare the fallback lines.
Teammate bot (optional, for the design and business lead): UAT checklist from the design ref and acceptance tests, deck outline from README and PLAN, list of missing screens and copy to supply, replacement-image checklist. Writes only to docs/ or its own files; never to apps/ or convex/.

## 6. Guardrails
- At most 2-3 concurrent coding agents; one per lane.
- 10-minute debug cap, then the labelled fallback; log it.
- No agent touches secrets or .env; keys live in Vercel and Convex settings set by Poon.
- No public deploy, no paid service, no stack change without Poon (first deploy approved at 11:20 per PLAN.md).
- Eligibility gate: all code is created at the event after organiser permission; no pre-event code, decks or assets; the design ref's embedded images are not used.
- Never claim unrun tests; every report lists the commands and real output summary.
- Feature stop 14:05; after that only bug fixes. Freeze 14:40; 14:40-15:00 is submission, not code.
