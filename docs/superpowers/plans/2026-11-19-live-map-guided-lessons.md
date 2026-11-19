# Live Map + Guided Lessons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A tabbed, friendlier UI with a live pitch-vs-resonance map, mic-distance and own-voice calibration, and 12 guided lessons (live drills for the measurable ones).

**Architecture:** Pure, vitest-tested logic in `dashboard-react/src/live/` and `src/lessons/`; thin React components on top, verified with Playwright (the project has no React component tests; vitest runs in node). `useLivePitch` gains a level reading and a resonance reading that also works on unvoiced (whisper) frames. A new tab shell replaces the one long scroll in `App.tsx`.

**Tech Stack:** React 18, TypeScript (`tsc -b`), Vite, vitest, pitchy, Playwright (devDependency of `dashboard-react`). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-19-live-map-guided-lessons-design.md`

## Global Constraints

- Work in `E:\QuantumWolf\Voice-Coach\dashboard-react`; tests: `npm test`; types/build: `npm run build` (`tsc -b && vite build`). Both must pass at the end of every task.
- No new npm dependencies.
- Pitch lesson band is F3 to F4: `PITCH_BAND_HZ = [174.6, 349.2]`; warn above 349.2 Hz (the guide's F4 limit).
- X (resonance) pass bar for choosing the measure, fixed before testing: the change caused by a pitch-only sweep (150 to 300 Hz, envelope fixed) must be at most 0.25 times the change caused by an F2 shift (1200 to 1800 Hz, pitch fixed).
- Mic-distance window: level within +/-6 dB of the calibrated reference is "good". Level gate for the map: -50 dBFS RMS (below it the dot is hidden).
- Live view never records or saves audio. Calibration and lesson-done marks are local preferences only.
- All localStorage access wrapped in try/catch; every screen must render correctly without it.
- Colours come from `useThemeColors()` / CSS variables; no hard-coded hex in components. Keep `prefers-reduced-motion` handling and screen-reader announcements.
- External links: `<a target="_blank" rel="noreferrer">` (Electron's `main.ts` already routes these to the system browser). Only these URLs may be used: `https://rentry.co/Lsguide`, `https://selenearchive.github.io/`, `https://selenearchive.github.io/guide`. Do not invent others.
- Lesson text is our own short paraphrase, credited to L's Voice Training Guide; no copying of its wording. Swallow-and-hold is not included.
- Code comments and docs in English. Coordinator (not subagents) makes git commits, once per wave; subagents leave changes uncommitted.

## Review Focus

- Silent or very quiet room: dot is hidden, not stuck at the last position. (Task 4, Task 8)
- Corrupt or missing localStorage JSON: defaults used, no crash. (Task 2, Task 3)
- Calibration edges equal or inverted (user says "dark" and "bright" the same, or swapped): no NaN or divide-by-zero. (Task 2)
- Pitch above F4 in a pitch lesson: visible "ease off" message, dot dimmed. (Task 5, Task 9)
- Reduced motion: no animated tail; map still updates at the slower rate. (Task 5)

## Model assignment

| Wave | Task | Model | Why |
|---|---|---|---|
| 1 (parallel) | 1 Resonance measure + synthetic spike | opus | signal-processing judgement, picks the measure |
| 1 | 2 Calibration logic | sonnet | well-specified pure code |
| 1 | 3 Lesson data + done state | haiku | structured data from a table, then reviewed |
| 1 | 5 LiveMap component | sonnet | canvas + pure helpers |
| 2 (parallel) | 4 Live hook: level + resonance | opus | audio hook, easy to break |
| 2 | 6 Calibration panel | sonnet | UI over Task 2 |
| 2 | 7 Tab shell | sonnet | restructures `App.tsx` |
| 3 | 8 Live screen | sonnet | composes Tasks 4-6 |
| 4 | 9 Lessons screen | sonnet | composes Tasks 3, 5, 8 |
| 5 | 10 Playwright check + docs | haiku | script and notes, then visual review by coordinator |
| end | Whole-branch review | opus | one fresh reviewer |

A reviewer (opus) checks each wave against the spec before the next wave starts.

---

### Task 1: Resonance measure chosen by a synthetic spike

**Files:**
- Create: `dashboard-react/src/live/resonance.ts`
- Test: `dashboard-react/src/live/resonance.test.ts`

**Interfaces:**
- Produces:
  - `export function resonanceRaw(mags: Float32Array, sampleRate: number): number`: unitless, larger = brighter, finite for any input (all-zero input returns the dark-most value, not NaN).
  - `export const DEFAULT_EDGES: { dark: number; bright: number }`: raw values for a typical dark and bright voice, taken from the spike.
- `mags` has the layout `useLivePitch` already uses: linear magnitudes, `fftSize / 2` bins, bin spacing `sampleRate / (2 * mags.length)`.

- [ ] **Step 1: Write the test helper and failing tests.** In the test file, a helper `synth(pitchHz, f2Hz, opts?: { whisper?: boolean }): Float32Array` builds 2048-bin magnitudes at 48 kHz: harmonics of `pitchHz` with a -12 dB/octave source tilt, shaped by two resonance peaks (F1 fixed at 600 Hz, F2 = `f2Hz`); whisper mode uses a flat noise-like source (deterministic, no `Math.random`) with the same envelope. Tests:
  - `pitch-only sweep moves resonanceRaw at most 0.25x of an F2 shift`: `|r(300,1500) - r(150,1500)| <= 0.25 * |r(200,1800) - r(200,1200)|`.
  - `brighter F2 gives a higher raw value` at pitches 150, 220 and 300.
  - `whisper: brighter F2 gives a higher raw value`.
  - `all-zero spectrum returns a finite number`.
- [ ] **Step 2: Run** `npx vitest run src/live/resonance.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement `resonanceRaw`.** Try these candidates in a scratch comparison and keep the one that meets the pass bar with the largest margin: (a) the existing spectral centroid, (b) energy ratio in dB above versus below a split near 1500 Hz, (c) centroid of the spectrum after smoothing across several harmonics. Put the winner in `resonance.ts`; record each candidate's measured ratio in a comment block above it. Set `DEFAULT_EDGES` from the synthetic dark (F2 1200) and bright (F2 1800) values at 200 Hz. If no candidate meets the bar, ship the least pitch-sensitive one, keep the test asserting the best achieved ratio, and say so in the report.
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: PASS.

### Task 2: Calibration logic

**Files:**
- Create: `dashboard-react/src/live/calibration.ts`
- Test: `dashboard-react/src/live/calibration.test.ts`

**Interfaces:**
- Produces:
  - `export interface Edges { dark: number; bright: number }`
  - `export interface Calibration { refLevelDb: number | null; edges: Edges | null }`
  - `export type DistanceCue = "unset" | "close" | "good" | "far"`
  - `export const GOOD_WINDOW_DB = 6; export const LEVEL_GATE_DB = -50;`
  - `export function distanceCue(levelDb: number, refDb: number | null): DistanceCue` (louder than ref + window = "close", quieter than ref - window = "far", `"unset"` when `refDb` is null)
  - `export function normalizeX(raw: number, edges: Edges): number` (0 at dark, 1 at bright, clamped to 0..1; equal edges return 0.5; inverted edges still map the "dark" value to 0)
  - `export function medianOf(samples: number[]): number | null` (null for an empty list; ignores non-finite values)
  - `export function loadCalibration(): Calibration` and `export function saveCalibration(c: Calibration): void` (key `vc:calibration`; corrupt JSON, wrong shape or no storage returns `{ refLevelDb: null, edges: null }`)

- [ ] **Step 1: Write failing tests**, one per behaviour above, including: `normalizeX` with equal edges returns 0.5 and never NaN; inverted edges; corrupt JSON string in storage returns defaults; `distanceCue(-20, -20) === "good"`, `(-10, -20) === "close"`, `(-30, -20) === "far"`, `(-20, null) === "unset"`; `medianOf([])` is null and `medianOf([1, NaN, 3])` is 2.
- [ ] **Step 2: Run** `npx vitest run src/live/calibration.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the functions above in `calibration.ts`.
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: PASS.

### Task 3: Lesson data and done-state

**Files:**
- Create: `dashboard-react/src/lessons/lessons.ts`, `dashboard-react/src/lessons/lessons.test.ts`

**Interfaces:**
- Produces:
  - `export type DrillKind = "whisperSiren" | "pitchHold" | "resonanceHold" | "intonation"`
  - `export interface Lesson { id: number; level: 1 | 2 | 3 | 4; title: string; difficulty: "easy" | "medium" | "hard"; summary: string; links: { label: string; url: string }[]; routine: string; drill?: DrillKind; safety?: string }`
  - `export const LESSONS: Lesson[]` (12 entries, ids 1-12, in the spec's table order; `drill` set only for lessons 2 (whisperSiren), 3 (pitchHold), 4 (resonanceHold), 6 (intonation); lesson 8 has no drill in this version)
  - `export const PITCH_BAND_HZ: [number, number]` = `[174.6, 349.2]`
  - `export function nextLesson(done: ReadonlySet<number>): Lesson` (lowest-id lesson not done; the last lesson when all are done)
  - `export function loadDone(): Set<number>` / `export function saveDone(ids: ReadonlySet<number>): void` (key `vc:lessonsDone`; corrupt or missing returns an empty set)

- [ ] **Step 1: Write failing tests:** `LESSONS has 12 entries with ids 1..12`; `only lessons 2,3,4,6 have a drill`; `every link url is one of the three allowed URLs` (from Global Constraints); `no lesson text mentions "swallow"`; `nextLesson` on an empty set is lesson 1, with `{1,2}` is lesson 3, with all ids is lesson 12; `loadDone` on corrupt JSON returns an empty set; save then load round-trips.
- [ ] **Step 2: Run** `npx vitest run src/lessons/lessons.test.ts`. Expected: FAIL.
- [ ] **Step 3: Write the lesson data.** For each of the 12 lessons: `title`, `difficulty` and `level` as in the guide (levels 1-4, three lessons each), a 2-4 sentence `summary` in your own words (what it trains and why), `routine` (one or two sentences of daily practice, no durations beyond what the spec states), `links` pointing at the guide plus, where relevant, the Selene home or guide page. `safety` for lessons 2, 3 and 4: stop if it hurts or the voice goes hoarse, sip water, no pitch above F4. Add one line crediting L's Voice Training Guide in the data file header comment.
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: PASS.

### Task 4: Live hook exposes level and resonance

**Files:**
- Modify: `dashboard-react/src/live/livePitch.ts` (extend `LivePitch`, `useLivePitch`)
- Test: `dashboard-react/src/live/livePitch.test.ts`

**Interfaces:**
- Consumes: `resonanceRaw` (Task 1), `LEVEL_GATE_DB` (Task 2).
- Produces:
  - `export function rmsDb(wave: Float32Array): number` (dBFS, clamped to a floor of -100; empty or all-zero input returns -100)
  - `LivePitch` gains `levelDb: number` and `resonanceRaw: number | null`. `resonanceRaw` is computed on every analysis tick whose `levelDb >= LEVEL_GATE_DB`, voiced or not (so whisper works), otherwise null. `centroidHz` stays so `LiveView` keeps compiling until Task 8.

- [ ] **Step 1: Write failing tests** in `livePitch.test.ts`: `rmsDb of a full-scale constant is about 0`, `rmsDb of all zeros is -100`, `rmsDb of an empty array is -100`, `rmsDb of half amplitude is about -6.02`.
- [ ] **Step 2: Run** `npx vitest run src/live/livePitch.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `rmsDb`, then compute `levelDb` from `wave` and `resonanceRaw` from the already-converted `mags` inside the tick; keep pitch gating unchanged.
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: PASS.

### Task 5: LiveMap component

**Files:**
- Create: `dashboard-react/src/components/LiveMap.tsx`, `dashboard-react/src/live/mapGeometry.ts`
- Test: `dashboard-react/src/live/mapGeometry.test.ts`

**Interfaces:**
- Consumes: `LiveRange`, `RANGE_HZ`, `logFraction`, `clipBand` from `live/livePitch.ts`.
- Produces:
  - In `mapGeometry.ts`: `export interface MapGoal { pitchBand?: [number, number]; xBand?: [number, number]; capHz?: number }`; `export function mapPoint(hz: number, x: number, range: [number, number], w: number, h: number): { px: number; py: number }` (x 0..1 left to right; high pitch at the top; log scale; clamped to the canvas); `export function inGoal(hz: number | null, x: number | null, goal: MapGoal | undefined): boolean` (true when no goal; a missing reading counts as outside; `capHz` exceeded counts as outside); `export function overCap(hz: number | null, goal: MapGoal | undefined): boolean`.
  - In `LiveMap.tsx`: `export function LiveMap(props: { hz: number | null; x: number | null; range: LiveRange; goal?: MapGoal; xOnly?: boolean; reducedMotion: boolean }): JSX.Element`. Draws a canvas with labelled axes ("darker" / "brighter" at the ends of X, "lower" / "higher" on Y with Hz ticks), the goal zone drawn with a named label, the dot, and a short fading tail (no tail when `reducedMotion`). The dot is dimmed when `inGoal` is false. `xOnly` draws the dot on a horizontal midline (whisper drills). Hidden dot when `x` is null. Has `role="img"` and an `aria-label` that states what is shown.

- [ ] **Step 1: Write failing tests** for `mapPoint` (low-left corner, high-right corner, a mid value on the log scale, out-of-range clamped), `inGoal` (no goal true; inside true; below band false; `capHz` exceeded false; null hz false) and `overCap`.
- [ ] **Step 2: Run** `npx vitest run src/live/mapGeometry.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `mapGeometry.ts`, then `LiveMap.tsx` using the same canvas pattern as `LiveView.tsx` (theme colours from `useThemeColors`, redraw in an effect).
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: PASS.

### Task 6: Calibration panel

**Files:**
- Create: `dashboard-react/src/components/CalibrationPanel.tsx`

**Interfaces:**
- Consumes: `Calibration`, `medianOf`, `loadCalibration`, `saveCalibration`, `distanceCue`, `GOOD_WINDOW_DB` (Task 2); `LivePitch` (Task 4).
- Produces: `export function CalibrationPanel(props: { live: LivePitch; listening: boolean; calibration: Calibration; onChange: (c: Calibration) => void }): JSX.Element`. Two steps with plain wording: "Set your mic distance" (speak normally for 5 s; stores the median `levelDb` as `refLevelDb`) and "Set your dark and bright" (say it dark for 5 s, then bright for 5 s; stores the medians of `resonanceRaw` as `edges`). Both buttons are disabled with an explanatory line when not listening; a "Reset" clears them; a status line shows "uncalibrated" or the saved state. Saves through `saveCalibration`. If a capture collects no usable samples it shows "didn't hear anything, try again" and keeps the old value.

- [ ] **Step 1: Implement** the component; sample collection runs from the `live` prop via an effect while a capture is active.
- [ ] **Step 2: Run** `npm run build`. Expected: PASS (types). Visual check happens in Task 10.

### Task 7: Tab shell

**Files:**
- Create: `dashboard-react/src/lib/tabs.ts`, `dashboard-react/src/lib/tabs.test.ts`, `dashboard-react/src/components/AppTabs.tsx`
- Modify: `dashboard-react/src/App.tsx` (return block, lines ~147-496), `dashboard-react/src/index.css` (tab styles, consistent section width and alignment)

**Interfaces:**
- Produces: `export type TabId = "today" | "live" | "lessons" | "takes" | "progress"`; `export const TABS: { id: TabId; label: string }[]` (labels "Today", "Live", "Lessons", "Takes", "Progress"); `export function parseTab(v: string | null): TabId` (anything unknown returns "today"); `export function AppTabs(props: { active: TabId; onChange: (t: TabId) => void }): JSX.Element` (`role="tablist"`, arrow-key navigation, saved under `vc:tab` with try/catch).
- Consumes: `nextLesson`, `loadDone` (Task 3) for the Today tab.

- [ ] **Step 1: Write failing tests** for `parseTab` (each valid id, `null`, `"nonsense"`).
- [ ] **Step 2: Run** `npx vitest run src/lib/tabs.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `tabs.ts` and `AppTabs.tsx`.
- [ ] **Step 4: Restructure `App.tsx`** into tabs without changing the behaviour of any existing component: Today = a card with the next lesson (title, one-line summary, "Open lesson" button that switches to Lessons) and a "Start listening" shortcut to Live; Live = `<LiveView />` for now (replaced in Task 8); Lessons = a placeholder line until Task 9; Takes = `RecordButton`, `Teleprompter`, recording switcher, latest-take sections, Reference targets, Singing, trends, all recordings, cheat sheet; Progress = `<Progress refreshKey={refreshKey} />`. Header, theme toggle, settings and modals stay above the tabs. Section headings use the same width and alignment. The `loading engine` badge must not cover content (move it or give the page bottom padding).
- [ ] **Step 5: Run** `npm test` and `npm run build`. Expected: PASS.

### Task 8: Live screen

**Files:**
- Create: `dashboard-react/src/components/LiveScreen.tsx`
- Modify: `dashboard-react/src/App.tsx` (Live tab renders `LiveScreen`); `dashboard-react/src/components/LiveView.tsx` is no longer used by App but stays until Task 10 confirms nothing else imports it, then delete it and its imports.

**Interfaces:**
- Consumes: `useLivePitch` (Task 4), `LiveMap` and `MapGoal` (Task 5), `CalibrationPanel` (Task 6), `normalizeX`, `distanceCue`, `loadCalibration`, `LEVEL_GATE_DB` (Task 2).
- Produces: `export function LiveScreen(props: { goal?: MapGoal; xOnly?: boolean; heading?: string; onStopped?: () => void }): JSX.Element`. One large primary button ("Start listening" / "Stop"), one line saying live does not record while Takes does, the `LiveMap`, a plain-language readout (note name and Hz, or "no voice detected"), the distance cue ("a bit close / good / a bit far", only when calibrated), and an "Options" disclosure holding range (Speech / Singing), band picker (reference targets, as in `LiveView`) and the `CalibrationPanel`. The dot is hidden when `levelDb < LEVEL_GATE_DB`. Keeps `LiveView`'s mic error messages, mic release on unmount, reduced-motion redraw rate and the once-a-second `aria-live` announcement.

- [ ] **Step 1: Implement** `LiveScreen`, moving over the behaviours listed from `LiveView.tsx` (stream start/stop with `RAW_AUDIO` and the saved device id, error messages, announce interval).
- [ ] **Step 2: Wire it** into the Live tab in `App.tsx`.
- [ ] **Step 3: Run** `npm test` and `npm run build`. Expected: PASS.

### Task 9: Lessons screen

**Files:**
- Create: `dashboard-react/src/components/LessonsView.tsx`, `dashboard-react/src/lessons/drillGoals.ts`, `dashboard-react/src/lessons/drillGoals.test.ts`, `dashboard-react/src/lib/restTimer.ts`, `dashboard-react/src/lib/restTimer.test.ts`
- Modify: `dashboard-react/src/App.tsx` (Lessons tab renders `LessonsView`)

**Interfaces:**
- Consumes: `LESSONS`, `Lesson`, `DrillKind`, `PITCH_BAND_HZ`, `nextLesson`, `loadDone`, `saveDone` (Task 3); `LiveScreen` (Task 8); `MapGoal` (Task 5).
- Produces:
  - `export function drillGoal(kind: DrillKind): { goal: MapGoal; xOnly: boolean }`: `pitchHold` = `{ pitchBand: PITCH_BAND_HZ, capHz: 349.2 }`; `resonanceHold` = same pitch band plus `xBand: [0.6, 1]`; `whisperSiren` = `{ xBand: [0, 1] }` with `xOnly: true`; `intonation` = pitch band only.
  - `export const REST_AFTER_MS = 10 * 60 * 1000;` `export function shouldRest(elapsedMs: number): boolean` (true at or after `REST_AFTER_MS`).
  - `export function LessonsView(): JSX.Element`: four level groups; each lesson is a card showing title, difficulty and a done checkbox; opening a card shows three steps, "Hear it" (summary and links), "Try it" (only when `drill` is set: embeds `LiveScreen` with that drill's goal), "Use it" (routine, a simple practice timer, and the rest-and-water prompt once `shouldRest` is true). Nothing is locked. When the drill is `pitchHold` or `resonanceHold` and pitch exceeds the cap, it shows "ease off, that's above the comfortable range".

- [ ] **Step 1: Write failing tests:** `drillGoal` values per kind as listed; `shouldRest(REST_AFTER_MS - 1)` is false, `shouldRest(REST_AFTER_MS)` is true, `shouldRest(0)` is false.
- [ ] **Step 2: Run** `npx vitest run src/lessons/drillGoals.test.ts src/lib/restTimer.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `drillGoals.ts` and `restTimer.ts`, then `LessonsView.tsx`; wire into the Lessons tab.
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: PASS.

### Task 10: Playwright check and docs

**Files:**
- Create: `scripts/screenshot_tabs.mjs`
- Modify: `docs/notes/known-issues.md`, `README.md` (one short section), Brain notes (`E:\QuantumWolf\Brain\projects\Voice-Coach\why.md` and `workflow.md`, committed in the Brain repo)

- [ ] **Step 1: Write `scripts/screenshot_tabs.mjs`** modelled on `scripts/screenshot_themes.mjs`: opens the dev or preview URL (`EUPHONIA_URL`, default `http://localhost:4173/`) with `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`, saves one screenshot per tab (Today, Live while listening, Lessons with lesson 3 open, Takes, Progress) into `screenshots/`, and prints any `pageerror`. Accept an `EUPHONIA_CHROMIUM` env var for a custom browser path (the installed Playwright expects a Chromium build that may not be present).
- [ ] **Step 2: Run** `npm run build`, serve with `npx vite preview --port 4173`, run the script, and report the screenshots for coordinator review. Expected: no `pageerror`, five screenshots.
- [ ] **Step 3: Update docs:** known issues (live resonance is approximate; formant tracking not used live; weight is not on the map; drills only for lessons 2, 3, 4, 6), README section on tabs, calibration and lessons, and the Brain notes with the lesson structure and the decision that L's guide is the lesson spine and Selene is linked clips.
- [ ] **Step 5: Run** `npm test`, `npm run build`, and `uv run pytest` from the repo root. Expected: all pass.

### Task 11: UI polish from the design review (added 2026-11-19, before Task 10)

**Files:** Modify `dashboard-react/src/components/LiveMap.tsx`, `LessonsView.tsx`, `LiveScreen.tsx`, `AppTabs.tsx` (only if needed), `dashboard-react/src/App.tsx`, `dashboard-react/src/index.css`; Delete `dashboard-react/src/components/LiveView.tsx`.

**Requirements (each is a visible defect or review finding):**
- Map axis words ("higher", "lower", "darker", "brighter") are never clipped at the canvas edges, including at 390 px width; goal and "upper limit" labels do not overlap and are readable (ink colour, not the pale zone colour).
- The map fills its column width (no fixed 600 px left-aligned box).
- Tabs fit on one row at 390 px width.
- Practice timer: themed buttons (no browser-default grey), labels "Start timer" / "Stop timer" plus a "Reset" button; rest prompt inside an `aria-live="polite"` region; step headings are `h3` not `h4`.
- Lesson links use theme colours (CSS variables), not default blue.
- The "Live listens without saving anything. Takes records a take for analysis." line appears once on the Live tab and not again inside each lesson's "Try it" (add a `hideIntro?: boolean` prop to LiveScreen).
- Today tab: one card (next lesson + "Open lesson" + "Start listening" + the one-sentence explanation); remove the separate "PRACTICE" card and its label.
- App.tsx clears `lessonId` after it has been used so the Lessons tab does not reopen a stale lesson.
- Delete `LiveView.tsx` (nothing imports it any more; verify with grep) and any imports/CSS used only by it.
- Existing upstream copy and emoji stay as they are (owner has not decided); do not restyle themes.
- Verify with Playwright screenshots at 1280 and 390 px (Today, Live listening, Lessons with lesson 3 open) and `npm test` + `npm run build`.

---

## Self-review notes

- Spec coverage: live map (T5, T8), calibration of mic distance and own-voice edges (T2, T6), X-honesty steps (T1 spike, T9 pitch band dimming, T2 and T6 calibration, after-take F2 untouched), friendlier UI and tabs (T7, T8), 12 lessons with drills for 2, 3, 4, 6 and self-study for the rest (T3, T9), safety and rest prompts (T3, T9), links only (Global Constraints), docs (T10). Gap noted: twang drill (lesson 8) intentionally not built; recorded in known issues.
- Types: `MapGoal`, `LivePitch`, `Calibration`, `Edges`, `DrillKind` are defined once and consumed under the same names.
- Not unit-tested by design: React components and the audio hook (node-only vitest); covered by Task 10 screenshots with a fake microphone. Real-voice behaviour is an owner hardware check.
