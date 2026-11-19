# Round 2, step 2: revised task list and handoff plan (budget-aware)

Supersedes the task order in `2026-11-19-round2-step2.md`; that file still holds the exact interfaces for its Tasks 1-6 (call them P1-P6 below). Spec: `docs/superpowers/specs/2026-11-19-round2-live-map-calibration-design.md` plus the GUI ideas the owner supplied (AuraVoice prototypes, 2026-11-19).

## Why this plan
The owner has limited usage in these hours. Goal: keep the expensive model for decisions and risky code, and push everything self-contained and testable to free or cheap workers. Every handed-off result is verified by tests I run, never trusted.

## Handoff tiers
| Tier | Worker | Use for | How it is checked |
|---|---|---|---|
| A | local-assistant `delegar` (free cloud models; `tarea="codigo"` for code, `"redaccion"` for wording, `backend="local"` for anything private). Stack checked up: openrouter, cloudflare, google, nvidia, local Ollama | Pure functions and text that need no repo access: the prompt carries the exact signatures and test cases | I write the file and run `npm test`; one retry with the error, then a Tier B worker does it |
| B | haiku/sonnet subagent with repo access | Wiring, components, CSS, mechanical edits, scripts, docs | its own tests + a batched sonnet review per wave + screenshots |
| C | opus subagent (or me) | Microphone and audio lifecycle, calibration wizard, final review | full review, no handoff |

Rules: never hand off anything with the Gemini key or other secrets (the stack routes secrets to local-only anyway); Tier A prompts are in English; chat to the owner in Spanish only if asked.

## Tasks (in order; independent ones can be drafted in parallel because Tier A touches no files until I write the result)

### Wave A: logic, no UI (cheap)
| # | Task | Tier | Notes |
|---|---|---|---|
| A1 | Sidecar `formants` command (P1) | B sonnet | Python + `vcParse.ts` |
| A2 | `f2Map.ts`, `voiceZones.ts`, `Calibration.f2Map` + tests (P2) | A (fallback B) | signatures and test cases are already in P2; ask for one file per call |
| A3 | `live/simulator.ts`: `simulate(scenario, t) -> { hz: number \| null; raw: number; levelDb: number }` for scenarios `target`, `hollow`, `pressed`, `heavy`, `silence`; deterministic for a given `t`; tests that each scenario stays in its documented region | A | scenarios from the prototype, regions expressed on our normalised x (0..1) and Hz |
| A4 | `live/coachAdvice.ts`: `coachAdvice(input: { hz: number \| null; x: number \| null; calibrated: boolean }) -> { tone: "ok" \| "hint"; title: string; message: string; lessonId?: number }` + tests (null inputs, each region, never the words "error" or "wrong") | A for the wording table (`redaccion`), then I or B wire logic | lessonId points to existing lessons (2 vocal tract, 3 pitch, 4 resonance, 6 intonation) |
| A5 | `live/gate.ts`: `levelToMeter(levelDb) -> number (0..1)`, `gateOk(levelDb, gateDb) -> boolean`, `gateFromSlider(v) -> number` (-65..-20) + tests | A | tiny; also turns the fixed -50 dB gate into a setting |
Review: one sonnet review of A1-A5 together.

### Wave B: Live screen (medium)
| # | Task | Tier | Notes |
|---|---|---|---|
| B1 | LiveMap grid, zones, bigger dot, average ring, edge marker kept (P3) | B sonnet | canvas needs a rendered check |
| B2 | Live controls: noise-gate slider, smoothing slider, level meter, Simulate Voice with scenario picker (uses A3, A5; hook takes the gate as a parameter) | B sonnet | labelled "Simulation" everywhere it is active; lets screenshots show a moving dot |
| B3 | Studio layout for Live at desktop width: contour and map side by side, tools column left (controls, reference tones A3/G3/F3 via existing `audio/pitchTone.ts`, phrase picker/teleprompter), coach card and session takes right; stacks on a phone | B sonnet | coach card uses A4 |
| B4 | Replace emoji used as icons in new UI with `react-icons` (already installed; no new dependency) | B haiku | mechanical |
Review: one sonnet review of B1-B4 with screenshots (simulation makes the dot visible).

### Wave C: calibration (high risk, keep strong model)
| # | Task | Tier | Notes |
|---|---|---|---|
| C1 | Calibration wizard and result screen (P4) | C opus | recorder on the live stream, sidecar F2, abort on mic loss, audio dropped after analysis |
Review: opus.

### Wave D: structure and polish (medium)
| # | Task | Tier | Notes |
|---|---|---|---|
| D1 | Navigation: Today, Live, Lessons, Practice, Results, Settings with sub-sections (P5) | B sonnet | |
| D2 | Contrast checker script and visual pass (P6): small node script that reads the theme tokens and prints text/background pairs below 4.5:1 | A for the script (pure, test with two known pairs), B for CSS fixes | |
| D3 | Docs, owner checklist, Brain note (P6) | B haiku | |
Review: sonnet, then one final opus review of the whole step.

### Later steps (not in this budget window unless the owner says so)
- Step 3 guided lessons: exercise player (timer, tone, drill text) and "today's flow" progress; lesson wording drafted by Tier A (`redaccion`), checked by the owner.
- Step 4 star diagram plus baseline-vs-today comparison.
- Step 5 note-by-note singing.
- Optional, only if the owner wants a Spanish UI: extract every UI string into a table (Tier B, mechanical), translate with `traducir` (local, free), owner proofreads.

## What I will not copy from the prototypes
Live numbers for R1/R2, harmonic bars H1-H4, vocal weight and larynx height are hard-coded or derived from brightness there; we cannot measure them live. The vocal-tract picture can appear only as a labelled teaching illustration in lessons. "Stability" is shown only if computed from real pitch steadiness.

## Budget notes
- Cheapest first: Wave A is mostly free-model work; I only run tests and write files.
- Reviews are batched per wave, not per task; diffs go to reviewers as files so they never enter my context.
- Screenshots are the main review cost for the UI: the Simulate mode lets one run of `scripts/screenshot_tabs.mjs` cover most states.
- If usage runs low mid-way, stop after any wave: each wave leaves the app building and tests green.
