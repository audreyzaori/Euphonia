# Voice Coach v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add saved dated results for singing and phrase matching with a Progress section, key-independent singing scoring, and deleting reference targets.

**Architecture:** Python gets a transposition-aware scoring mode (`--relative`) in `vc_analysis/singing.py` and `cli.py`. The Electron main process gets a sessions store (one JSON file per session in user-data), validators in `vcParse.ts`, and a `vc:deleteTarget` handler; the renderer gets a Progress section, a mode toggle on the singing page, auto-save after scored takes, and a delete button on reference targets.

**Tech Stack:** Python/parselmouth (pytest), TypeScript/React (vitest), Electron IPC (node test scripts).

**Spec:** `docs/superpowers/specs/2026-11-18-voice-coach-v2-design.md` (extends the v1 spec).

## Global Constraints

- Windows desktop, offline; GPL-3.0-or-later project; nothing is sent off-machine.
- The renderer never supplies a filesystem path or a flag outside the main-process allow-list (`electron/src/vcParse.ts`, `ipcHandlers.ts`); ids are checked against main's own listings; main assigns session `id` and `date`.
- Sessions hold numbers and a short label only: no audio, no file paths.
- Pitch ceiling for takes stays 1100 Hz; hit tolerance stays 50 cents.
- Compass-not-verdict tone; no hard-coded colors; blue zone color only for the masculine register.
- Browser/Pyodide build is out of scope: new screens show "desktop app only" when there is no `vc` bridge.
- Existing tests keep passing; the legacy CLI (`analyze.py <audio> --label ...`) is unchanged.

## Review Focus

- A saved session with null values (unvoiced notes, no transposition) must round-trip and render without NaN or "null" text.
- `--relative` with fewer than 2 voiced notes, all notes unvoiced, or an empty melody: no crash, falls back to exact mode, says so in the JSON.
- Octave handling: a melody sung exactly one octave lower is in tune in relative mode; a +/-600 cent error folds without flipping sign unpredictably.
- Corrupt, empty or hand-edited session/target files in user-data are skipped, never hide the others, never crash the Progress screen.
- Deleting a target: id traversal (`..`, separators, absolute path), a `source_path` in the JSON that points outside the targets folder (must not delete it), a target that is already gone, and deleting while a match take is being scored.

## Execution

Subagent-driven, one implementer per task, task review after each, final whole-branch review. Hardware and window checks stay "pending owner verification". Order: 1 -> 2 -> 3 -> 4.

---

### Task 1: Key-independent singing scoring (Python)

**Files:**
- Modify: `vc_analysis/singing.py`, `vc_analysis/cli.py`, `scripts/smoke_sidecar.py`
- Test: `tests/test_singing.py`

**Interfaces:**
- Consumes: `F0Track`, `Note`, `NoteResult`, `score_notes`, `align_notes` (existing).
- Produces: `fold_cents(c: float) -> float` (fold into [-600, 600)); `estimate_transposition(results: list[NoteResult]) -> float | None` (median of `fold_cents(median_cents_error)` over voiced notes; `None` if fewer than 2 voiced notes); `score_notes_relative(track: F0Track, notes: list[Note], tolerance_cents: float = 50.0) -> tuple[list[NoteResult], float | None]` (exact scoring, estimate, subtract and fold, re-evaluate `hit`; falls back to the exact results with `None` when the estimate is `None`). CLI: `sing <take> --melody <file> [--relative]` adds `mode` ("exact" | "relative"), `transposition_cents` (number | null), `transposition_semitones` (number | null), and a summary `{hits: int, voiced: int, total: int, mean_abs_cents: number | null}`; `--relative` with no estimate returns `mode: "exact"`.

- [ ] **Step 1: Write failing tests** in `tests/test_singing.py` (build tracks directly, no audio): `fold_cents(0)==0`, `fold_cents(700)==-500`, `fold_cents(-700)==500`, `fold_cents(1200)==0`, `fold_cents(600)==-600`; a track 300 cents sharp of a 3-note melody: exact mode all misses, relative mode all hits with `transposition_cents` ≈ 300 (±5); the same melody one octave lower: relative mode all hits, transposition folded to ≈ 0; one voiced note only -> `(exact results, None)`; all unvoiced -> `None`; empty notes -> `([], None)`; a wrong middle note (e.g. +200 cents from the rest) stays a miss in relative mode. Also a CLI-handler test: `--relative` on a synthetic wav 4 semitones high reports `mode: "relative"`, `transposition_semitones` ≈ 4 (±0.1), and a `summary` with `hits == voiced`.
- [ ] **Step 2:** Run `uv run pytest tests/test_singing.py -v`. Expected: FAIL (not defined).
- [ ] **Step 3:** Implement the three functions in `vc_analysis/singing.py` and the `--relative` flag plus summary and transposition fields in `vc_analysis/cli.py` (round via `analyze.clean`; keep every existing field and the exact-mode output unchanged except the added `mode`, `transposition_*` and `summary` keys).
- [ ] **Step 4:** Run the tests. Expected: PASS. Extend `scripts/smoke_sidecar.py` with one real-value check (a take 300 cents sharp: exact mode not all hits; `--relative` all hits with transposition within 5 cents of 300), rebuild the sidecar (`uv run scripts/build_sidecar.py`) and run `uv run scripts/smoke_sidecar.py`.
- [ ] **Step 5:** Commit: `git commit -m "feat: key-independent singing scoring"`.

### Task 2: Sessions store and target deletion (Electron main)

**Files:**
- Modify: `electron/src/vcParse.ts`, `electron/src/ipcHandlers.ts`, `electron/src/preload.ts`, `dashboard-react/src/vg-bridge.ts` (types)
- Test: `scripts/test_vc_parse.js` (or a new sibling script following its pattern)

**Interfaces:**
- Consumes: existing `readJsonDir`, `resolveWithinBase`, targets folder helpers, per-take token flow.
- Produces (types shared with the renderer): `SessionInput = { kind: "sing" | "match"; label: string; mode?: "exact" | "relative"; hits?: number | null; voiced?: number | null; total?: number | null; mean_abs_cents?: number | null; transposition_cents?: number | null; low_hz?: number | null; high_hz?: number | null; offset_semitones?: number | null; shape_error_semitones?: number | null }`; `Session = SessionInput & { id: string; date: string }`; `validateSession(input: unknown): SessionInput | null` (kind enum, `label` string 1..80 chars after trim, numbers finite or null, unknown keys dropped, anything else -> `null`); `isSafeId(id: unknown): boolean`. IPC: `vc:saveSession(input) -> Session | {error: string}`, `vc:listSessions() -> Session[]` (newest first; unreadable files skipped), `vc:deleteSession(id) -> boolean`, `vc:clearSessions() -> number` (count deleted), `vc:deleteTarget(id) -> boolean`. `buildVcArgs` accepts the boolean flag `--relative` for `sing` only (and never as `--relative=...`). Exposed on the bridge as `vc.saveSession`, `vc.listSessions`, `vc.deleteSession`, `vc.clearSessions`, `vc.deleteTarget`.

- [ ] **Step 1: Write failing tests**: `validateSession` accepts a full sing record and a match record, trims the label, drops unknown keys, converts `undefined` to missing, rejects label length 0 or 81, rejects `NaN`/`Infinity`/strings in numeric fields, rejects a kind of `"other"` and non-objects; `isSafeId` accepts a UUID and rejects `".."`, `"a/b"`, `"a\\b"`, absolute paths, empty string and non-strings; `buildVcArgs` accepts `sing` with `--relative` (and without), rejects `--relative` on `range`/`match`/`reference` and `--relative=1`.
- [ ] **Step 2:** Run `node scripts/test_vc_parse.js` after `cd electron && npm run build`. Expected: FAIL.
- [ ] **Step 3:** Implement the validators and `--relative` in `vcParse.ts`; implement the five handlers in `ipcHandlers.ts` (main assigns `id = randomUUID()` and `date = new Date().toISOString()`; files named `<id>.json` in `voice-coach-sessions/` under user-data; the folder is created on demand; list via the tolerant `readJsonDir`; `deleteSession` only for ids that exist in main's own listing; `deleteTarget` reads the target JSON, derives the clip file name from `source_path` with the basename only, resolves it inside the targets folder with `resolveWithinBase`, deletes the clip and the JSON, returns `false` if the id is unknown, and never deletes a path outside the folder even if `source_path` points elsewhere).
- [ ] **Step 4:** Run all node test scripts and `cd electron && npm run build` and the dashboard build (types). Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "feat: sessions store and target deletion in main process"`.

### Task 3: Singing mode, auto-save and Progress section (renderer)

**Files:**
- Create: `dashboard-react/src/components/Progress.tsx`, `dashboard-react/src/lib/progress.ts`
- Modify: `dashboard-react/src/pages/Singing.tsx`, `dashboard-react/src/components/PhraseMatch.tsx`, `dashboard-react/src/App.tsx`
- Test: `dashboard-react/src/lib/progress.test.ts`

**Interfaces:**
- Consumes: `vc.run`, `vc.saveSession`, `vc.listSessions`, `vc.deleteSession`, `vc.clearSessions`, the existing `LineChart` component, `Session`/`SessionInput` types, `--relative` support from Tasks 1-2.
- Produces: `progressSeries(sessions: Session[], kind: "sing" | "match"): { date: string; value: number }[]` (oldest first; sing value = `hits / voiced` as a 0-1 fraction, sessions with `voiced` 0 or null skipped; match value = `shape_error_semitones`, null skipped); `headline(sessions: Session[], kind: "sing" | "match"): string` (plain gentle sentence comparing the latest value with the median of the earlier ones; fewer than 2 sessions -> an encouraging "first result saved" line; never a verdict); `describeTransposition(cents: number | null): string` ("about 3 semitones lower than written", "right on the written pitch" when |cents| < 50, `""` for null).

- [ ] **Step 1: Write failing tests** for `progressSeries` (ordering oldest first, skip rules, fraction values), `headline` (0, 1, 2+ sessions; improving / steady / lower wording, gentle tone), `describeTransposition` (+300 -> "higher", -300 -> "lower", 20 -> "right on", null -> "", -1200 handled as exactly one octave lower when not folded: describe in semitones up to 12).
- [ ] **Step 2:** Run `cd dashboard-react && npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `lib/progress.ts`. In `Singing.tsx`: add a labeled "Exact pitch / In my own key" select (default "In my own key", remembered in `localStorage` `vc:singMode`, try/catch), pass `--relative` through `vc.run` when chosen, show `describeTransposition` and the summary after a take (exact-mode fallback message when the result says `mode: "exact"` although relative was chosen: "Not enough sung notes to find your key, scored against the written pitch"), then auto-save via `vc.saveSession({ kind: "sing", label: melody name, mode, hits, voiced, total, mean_abs_cents, transposition_cents, low_hz, high_hz })` and show "Saved to your progress" (or a readable error). In `PhraseMatch.tsx`: auto-save `{ kind: "match", label: target label, offset_semitones, shape_error_semitones }` the same way. Build `Progress.tsx`: section mounted in `App.tsx` with the saved sessions newest first (date, kind, label, headline numbers with null shown as "—"), one trend `LineChart` per kind that has at least 2 sessions, `headline(...)` text, per-entry delete button, and "Clear all history" with an in-page confirmation (no `window.confirm`); empty state text; refreshes after each save (a simple event or a shared `refreshKey` lifted in `App`); browser mode (no `vc` bridge) shows "desktop app only".
- [ ] **Step 4:** Run `npm test` and `npm run build`. Expected: PASS. State plainly what could not be run (GUI).
- [ ] **Step 5:** Commit: `git commit -m "feat: singing key mode, auto-saved results and Progress section"`.

### Task 4: Delete reference targets (renderer)

**Files:**
- Modify: `dashboard-react/src/components/ReferenceImport.tsx`
- Test: `dashboard-react/src/lib/` pure helper test if one is introduced

**Interfaces:**
- Consumes: `vc.deleteTarget(id: string): Promise<boolean>`, `vc.listTargets`.
- Produces: a per-target "Delete" control with an in-page confirmation ("Delete this reference and its copied clip? This can't be undone." with "Delete" and "Keep" buttons, focus moved to the confirmation, Escape cancels), disabled while a take for that target is being recorded or scored, error text on failure, list refresh on success.

- [ ] **Step 1:** Write a failing test for any pure state helper you introduce (for example the confirm-state reducer: idle -> confirming(id) -> deleting(id) -> idle, Escape returns to idle, deleting is not re-entrant); if no pure seam exists, state that and cover the behavior with the main-process tests from Task 2.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL (helper not defined).
- [ ] **Step 3:** Implement the control and wiring in `ReferenceImport.tsx` (and the reducer); real buttons, labels naming the target, `:focus-visible` via existing styles, no hard-coded colors, destructive action styled with existing tokens (not the blue masculine zone color).
- [ ] **Step 4:** Run `npm test`, `npm run build`, all node scripts, `uv run pytest`. Expected: PASS.
- [ ] **Step 5:** Update `docs/notes/known-issues.md` (remove the three owner decisions now built; keep what remains), then commit: `git commit -m "feat: delete reference targets from the screen"`.
