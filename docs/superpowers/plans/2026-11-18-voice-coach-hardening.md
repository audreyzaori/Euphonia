# Voice Coach Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the ten audit findings: time limits for the analyzer, label checks, a noise-robust singing gate, an ffmpeg packaging guard, tested file-deleting handlers with atomic writes, readable errors for damaged references, a startup-cost decision, and a privacy-clean history.

**Architecture:** New small Electron modules with no `electron` import (`spawnWithTimeout.ts`, `jsonStore.ts`) hold the logic so node scripts can test it; `sidecar.ts` and `ipcHandlers.ts` delegate to them. Python gets an intensity gate in `extract_f0`, a `load_reference` validator, timeouts in `to_wav_mono`, and atomic target writes. The history rewrite runs on a scratch clone and needs the owner's confirmation before any force-push.

**Tech Stack:** TypeScript/Node (electron, `scripts/test_*.js`), Python/parselmouth (pytest), PyInstaller, git (`filter-repo` or `filter-branch`).

**Spec:** `docs/superpowers/specs/2026-11-18-voice-coach-hardening-design.md`

## Global Constraints

- The renderer never supplies a filesystem path or a flag outside the allow-list (`electron/src/vcParse.ts`, `ipcHandlers.ts`); main assigns session `id` and `date`.
- Pitch ceiling for takes stays 1100 Hz; hit tolerance stays 50 cents; sessions hold numbers and a short label only.
- Timeouts: 120 s for `vc:run` commands, 90 s for each ffmpeg conversion; 300 s for the legacy speech-recording analysis.
- Reference label: 1..80 characters after trim; the Python file-name slug is cut to 40 characters.
- Noise gate for singing and range takes: 20 dB under the reference level (90th percentile of voiced-frame intensities); match takes and reference clips are not gated; default `None` for every other caller.
- No force-push, history rewrite, or repo setting change without the owner's explicit confirmation.
- GPL-3.0-or-later; Windows desktop; offline; compass-not-verdict tone; no hard-coded colors; no audio committed.
- Existing tests keep passing; the legacy CLI (`analyze.py <audio> --label ...`) keeps working.

## Review Focus

- A take that is only silence, or only a steady hum, must give "no voice heard"/a readable error, never a crash or a divide by zero (Task 3 test).
- Labels with emoji, right-to-left text, a leading `-`, spaces only, or 81 characters (Task 2 tests).
- A timeout that fires just as the child exits or writes its last output: one settle only, no unhandled rejection, no orphan process (Task 1 test).
- A crashed atomic write leaves a `.tmp` file: listings must ignore it and never return it as a record (Task 5 test).
- `ffmpeg.exe` as an LFS pointer text file that happens to be large, or a real binary that is small: detect by content, not only size (Task 4 test).

## Execution

Subagent-driven, one implementer per task, a task review after each, then a final whole-branch review. Order: 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8. Two owner gates: Task 7 (only if the measurement says switch) and Task 8 (force-push). Window, mic, installer and real-audio checks stay "pending owner verification".

## Assignment (who builds, who delegates, who reviews)

Source: the Brain notes. Rule: delegate to the free models (MCP `delegar`, tool `local-assistant`) only a self-contained piece whose test is written first and can be run; keep process control, file deletion, git history, Praat/audio specifics, and every final review with Claude. The implementer subagent does the delegating and checks `estado` first; if the tool is unavailable it writes the piece itself.

| Task | Implementer (Claude model) | Delegated piece (to free models) | Reviewer (Claude model) |
|---|---|---|---|
| 1 Time limits | sonnet | none (process-kill logic is critical and platform-specific) | **opus** (kills processes, timing races) |
| 2 Label checks | sonnet | `validateLabel` + its test table (`tarea=codigo`, tests pasted from Step 1) | sonnet |
| 3 Noise gate | sonnet | the numpy/`wave` synthesis of the hum-then-sing test wav (`tarea=codigo`); the Praat intensity gate itself stays with Claude (API detail, verified by tests) | **opus** (audio correctness, thresholds) |
| 4 ffmpeg guard | sonnet | `checkFfmpeg` + its tests (`tarea=codigo`) | sonnet |
| 5 JSON store | sonnet | `writeJsonAtomic`, `listIds`, `readJsonDir` and their tests (`tarea=codigo`); the deleting functions (`deleteTarget`, `deleteSession`, `clearSessions`) stay with Claude | **opus** (deletes files) |
| 6 Damaged targets | sonnet | `load_reference` validation table + tests (`tarea=codigo`) | sonnet |
| 7 Startup timing | sonnet | `scripts/time_sidecar.py` (`tarea=codigo`); the switch decision and the optional rebuild stay with Claude and the owner | sonnet |
| 8 Privacy/history | **Claude controller only** (no subagent, no delegation) | none: prompts to cloud models must never contain the personal email, repo paths or history details | **opus** (reads the dry-run result before the owner is asked) |
| Final whole-branch review | n/a | none | **fable** (most capable) |

**Delegation protocol (every delegated piece):**
1. The test is written and committed first; the prompt pastes the signature, the exact test, and the constraints, asks for "only a code block", and is written in English.
2. Run the test. PASS: keep it and read it once. FAIL: retry once with the error pasted in; a second FAIL: Claude writes it.
3. Check the `[answered by <backend>/<model>]` line; if it fell back to the local Ollama model (8k context) keep prompts short.
4. Never put personal data in a prompt: no email, no machine paths, no recordings, no commit history. The router only detects secrets, not personal data.
5. Never delegate: timeouts and process killing, anything that deletes files, anything touching git history, the noise-gate threshold choice, and every review.
6. Reviewers read the diff and the report only; a review is never delegated. Scoped re-reviews of small fix diffs use sonnet; fix rounds 4-5 escalate the implementer one tier (opus).

---

### Task 1: Time limits and process cleanup for the analyzer

**Files:**
- Create: `electron/src/spawnWithTimeout.ts`, `scripts/test_spawn_timeout.js`
- Modify: `electron/src/sidecar.ts` (use the helper in `runAnalyze` and `runVcCommand`; kill children on quit), `analyze.py` (`to_wav_mono` timeout), `vc_analysis/pitch.py` (readable message), `tests/test_pitch.py`

**Interfaces:**
- Produces: `spawnWithTimeout(cmd: string, args: string[], opts: SpawnOptions, timeoutMs: number): Promise<{ stdout: string; stderr: string; code: number | null }>` (rejects `Error("analysis timed out after <N> s - try a shorter clip")` after killing the whole process tree; settles exactly once; tracks live children); `killAllChildren(): void`; Python constant `FFMPEG_TIMEOUT_S = 90.0` in `analyze.py` and `to_wav_mono(src)` raising `TimeoutError("ffmpeg took too long converting this file (over 90 s) - try a shorter clip or a wav file")` after cleaning its temp folder.
- Consumes: `parseVcOutput(stdout, code, stderr)` from `vcParse.ts`; `wav_for` from `vc_analysis/pitch.py`.

- [ ] **Step 1: Write failing tests.** `scripts/test_spawn_timeout.js` (after `cd electron && npm run build`): (a) spawning `node -e "setTimeout(()=>{},60000)"` with `timeoutMs=300` rejects with a message containing `timed out` within 3 s and the pid is gone afterwards (`process.kill(pid, 0)` throws); (b) a child that prints `ok` and exits 0 resolves `{stdout: "ok\n", code: 0}` and is not killed; (c) a child that exits 0 at about the same time as the timeout (timeout 200 ms, child sleeps 200 ms) settles once, either way, with no unhandled rejection (listen to `process.on("unhandledRejection")` and fail the script if it fires); (d) `killAllChildren()` ends a still-running child. In `tests/test_pitch.py` add `test_ffmpeg_timeout_is_readable_and_cleans_up`: monkeypatch `subprocess.run` in `analyze` to raise `subprocess.TimeoutExpired`, call `to_wav_mono` on a dummy non-wav file, assert `TimeoutError` with "ffmpeg took too long" and that the temp folder it created is gone (monkeypatch `tempfile.mkdtemp` to record the folder).
- [ ] **Step 2:** Run `node scripts/test_spawn_timeout.js` and `uv run pytest tests/test_pitch.py -v`. Expected: FAIL (not defined).
- [ ] **Step 3: Implement** `spawnWithTimeout.ts` (on win32 kill with `taskkill /PID <pid> /T /F`, elsewhere `process.kill(-pid)` or `child.kill("SIGKILL")`; clear the timer on close; a `settled` flag so close-after-timeout never resolves a second time). In `sidecar.ts` use it with 120 000 ms for `runVcCommand` and 300 000 ms for `runAnalyze` (keep `parseVcOutput` handling and the existing error text for `runAnalyze`), and register `app.on("before-quit", killAllChildren)`. In `analyze.py` add `FFMPEG_TIMEOUT_S` and pass `timeout=FFMPEG_TIMEOUT_S` to `subprocess.run`, converting `subprocess.TimeoutExpired` into the `TimeoutError` above while keeping the existing temp-folder cleanup.
- [ ] **Step 4:** Run both test commands plus `cd electron && npm run build`, every `node scripts/test_*.js`, and `uv run pytest`. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "fix: time limits and process cleanup for analyzer and ffmpeg"`.

### Task 2: Reference label checks in the main process

**Files:**
- Modify: `electron/src/vcParse.ts`, `vc_analysis/reference.py`
- Test: `scripts/test_vc_parse.js`, `tests/test_reference.py`

**Interfaces:**
- Produces: `validateLabel(input: unknown): string | null` in `vcParse.ts` (trimmed string of 1..80 characters counted in UTF-16 units like `validateSession`, else `null`); `buildVcArgs` emits the sidecar argument as the single string `--label=<label>`; in `reference.py` the slug is `slug[:40]`.

- [ ] **Step 1: Write failing tests.** In `scripts/test_vc_parse.js`: `validateLabel("  Mi voz  ")` is `"Mi voz"`; `""`, `"   "`, 81 characters, a number and `null` give `null`; 80 characters passes; an emoji label and an Arabic label pass; a label `"-x"` passes `validateLabel` and `buildVcArgs(["reference","--label","-x"], ...)` returns an argv containing exactly `--label=-x` and no separate `--label`; a label starting with `--` is still rejected. In `tests/test_reference.py`: `build_reference` on a 1.2 s wav with a 120-character label gives an id whose slug part is at most 40 characters; the `_reference` CLI handler accepts `["clip.wav", "--label=-x", "--store-dir", dir]` and returns a target labelled `-x`.
- [ ] **Step 2:** Run `node scripts/test_vc_parse.js` (after `cd electron && npm run build`) and `uv run pytest tests/test_reference.py -v`. Expected: FAIL.
- [ ] **Step 3: Implement** `validateLabel`, use it in the `reference` branch of `buildVcArgs` (message `reference label must be 1-80 characters`), emit `--label=<label>` followed by the existing `--store-dir`, and cut the slug in `build_reference`.
- [ ] **Step 4:** Run the two test commands, then all node scripts, `uv run pytest`, and the dashboard build. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "fix: validate reference labels in main and shorten file-name slugs"`.

### Task 3: Noise gate for singing takes

**Files:**
- Modify: `vc_analysis/pitch.py` (`extract_f0`), `vc_analysis/singing.py` (`align_notes`), `vc_analysis/cli.py` (`_take_track`), `scripts/smoke_sidecar.py`
- Test: `tests/test_pitch.py`, `tests/test_singing.py`

**Interfaces:**
- Produces: `extract_f0(path: str, floor: float = 75.0, ceiling: float = 1100.0, min_db_below_peak: float | None = None) -> F0Track` (when set, frames whose intensity is more than that many dB below the 90th-percentile voiced-frame level become `None`); `ONSET_MIN_RUN = 5` in `singing.py` and `align_notes` using the first run of at least `ONSET_MIN_RUN` consecutive voiced frames as the onset (no such run: return the notes unchanged).
- Consumes: `F0Track`, `Note`, `make_tone`.

- [ ] **Step 1: Write failing tests.** `tests/test_pitch.py`: a wav of 1 s of a quiet 100 Hz tone (amplitude 0.01) followed by 1 s of a loud 220 Hz tone (amplitude 0.5), built with numpy and the `wave` module: with `min_db_below_peak=20` every frame in the first second is `None` and the median voiced Hz of the second second is within 3 Hz of 220; with the default `None` some first-second frames are voiced (proves the default is unchanged). A silent wav and a hum-only wav (only the quiet 100 Hz tone): `extract_f0(..., min_db_below_peak=20.0)` returns without error on both, and the CLI `range` handler on the silent wav returns the existing "No voiced sound found in this take." error JSON with exit code 1. `tests/test_singing.py`: a track with one isolated voiced frame at t=0.1 and a run of voiced frames starting at t=1.0: `align_notes` shifts the first note to 1.0, not 0.1; a track whose longest voiced run is 3 frames leaves the notes unchanged; existing alignment tests still pass.
- [ ] **Step 2:** Run `uv run pytest tests/test_pitch.py tests/test_singing.py -v`. Expected: FAIL.
- [ ] **Step 3: Implement** the gate in `extract_f0` with Praat's intensity (`sound.to_intensity()` interpolated at the pitch frame times; Praat's `Get value at time`), `ONSET_MIN_RUN` in `align_notes`, and pass `min_db_below_peak=20.0` from `_take_track` in `cli.py` (passed for `sing` and `range` only; `match` takes and `reference` clips are not gated).
- [ ] **Step 4:** Run `uv run pytest`, rebuild the sidecar (`uv run scripts/build_sidecar.py`), extend `scripts/smoke_sidecar.py` with the hum-then-sing wav (`sing` hits the first note, `range` high end within 10% of 220 and low end not near 100) and run `uv run scripts/smoke_sidecar.py`. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "fix: ignore background hum and clicks when scoring singing takes"`.

### Task 4: Packaging guard for ffmpeg

**Files:**
- Create: `scripts/check_ffmpeg.mjs`, `scripts/test_check_ffmpeg.js`
- Modify: `electron/package.json` (run the check before the electron-builder script), `README.md` (one line)

**Interfaces:**
- Produces: `scripts/check_ffmpeg.mjs` exporting `checkFfmpeg(file: string): { ok: boolean; reason: string }` and running it on `electron/resources/ffmpeg/ffmpeg.exe` when executed directly (exit code 1 with the reason when not ok): not ok if the file is missing, smaller than 1 000 000 bytes, or starts with the text `version https://git-lfs`.

- [ ] **Step 1: Write failing tests** (`scripts/test_check_ffmpeg.js` using temp files): a missing file, a 130-byte LFS pointer, a 2 MB file that starts with `version https://git-lfs.github.com/spec/v1`, and a 500-byte stub are not ok with distinct readable reasons; a 2 MB file starting with the bytes `MZ` is ok.
- [ ] **Step 2:** Run `node scripts/test_check_ffmpeg.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `check_ffmpeg.mjs` (read only the first 64 bytes plus `statSync` size). In `electron/package.json` make the packaging script (the one that calls `electron-builder`; find it) run `node ../scripts/check_ffmpeg.mjs &&` first; do NOT add it to CI (CI checks out without LFS). Add one README line: "Packaging fails fast if ffmpeg.exe is an LFS pointer; run `git lfs pull`."
- [ ] **Step 4:** Run the test script and `node scripts/check_ffmpeg.mjs` on this checkout (the real file). Expected: PASS and exit code 0.
- [ ] **Step 5:** Commit: `git commit -m "fix: fail packaging when ffmpeg.exe is an LFS pointer or stub"`.

### Task 5: Tested, atomic JSON store for sessions and targets

**Files:**
- Create: `electron/src/jsonStore.ts`, `scripts/test_json_store.js`
- Modify: `electron/src/ipcHandlers.ts` (delegate to the store), `vc_analysis/cli.py` (atomic target write), `tests/test_reference.py`

**Interfaces:**
- Produces (no `electron` import; every function takes its folder as an argument): `writeJsonAtomic(file: string, data: unknown): void` (write `<file>.tmp`, then rename); `readJsonDir(dir: string): { id: string; data: unknown }[]` (only `*.json`, never `*.tmp`; bad files skipped); `listIds(dir: string): string[]` (names of `*.json` files without extension, no parsing); `listSessions(dir: string): Session[]`; `saveSession(dir: string, input: unknown): Session | { error: string }`; `deleteSession(dir: string, id: unknown): boolean`; `clearSessions(dir: string): number`; `deleteTarget(dir: string, id: unknown): boolean`. Behavior is identical to the current handlers in `ipcHandlers.ts:120-171` (same validation via `validateSession`, `isSafeId`, `safeClipPath`, JSON first then clip best-effort).
- Consumes: `validateSession`, `isSafeId`, `safeClipPath`, `Session` from `vcParse.ts`.

- [ ] **Step 1: Write failing tests** in `scripts/test_json_store.js` using temp folders: `writeJsonAtomic` leaves no `.tmp` and the content reads back; a leftover `abc.json.tmp` is ignored by `readJsonDir`, `listIds` and `listSessions`; `listIds` returns names without parsing (a file with invalid JSON still appears); `listSessions` skips a corrupt file, a file whose inner `id` differs from its file name, and a file that fails `validateSession`, and sorts newest first; `saveSession` rejects invalid input without writing and returns `{error}`, and a saved record appears in `listSessions`; `deleteSession` returns `false` for an unknown id, a non-string, `".."` and `"a/b"`, and removes only the named file; `clearSessions` deletes only valid session files (a stray `notes.txt` and a corrupt json stay) and returns the count; `deleteTarget`: removes the JSON and the clip, returns `false` for an unknown id, still returns `true` and keeps going when the clip is missing or is a directory, and never deletes a file outside the folder when `source_path` is `../../x.wav` or an absolute path. In `tests/test_reference.py`: the `_reference` handler leaves no `.tmp` and a pre-existing `x.json.tmp` does not break it.
- [ ] **Step 2:** Run `node scripts/test_json_store.js` (after `cd electron && npm run build`) and `uv run pytest tests/test_reference.py -v`. Expected: FAIL.
- [ ] **Step 3: Implement** `jsonStore.ts` by moving the handler logic out of `ipcHandlers.ts` (the handlers keep only the `ipcMain.handle` wiring, path lookup via `paths.ts`, and `unknown`-argument checks); in `vc:run` for `match` use `listIds(getReferenceTargetsDir())` instead of parsing every target; in `cli.py` write the target JSON to `<id>.json.tmp` then `os.replace`.
- [ ] **Step 4:** Run all node scripts, `uv run pytest`, `cd electron && npm run build`, the dashboard build. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "refactor: tested JSON store with atomic writes for sessions and targets"`.

### Task 6: Readable errors for damaged reference targets

**Files:**
- Modify: `vc_analysis/reference.py`, `vc_analysis/cli.py` (`_match`), `vc_analysis/match.py` (empty contour guard)
- Test: `tests/test_reference.py`, `tests/test_match.py`

**Interfaces:**
- Produces: `class BadReference(Exception)`; `load_reference(path: str) -> ReferenceTarget` raising `BadReference("This reference is damaged - import it again")` for unreadable JSON, a missing or extra key, a non-numeric field, or an empty or non-list `contour_st`; `_match` uses it; `contour_match` raises `BadReference` (not `NoVoicedSpeech`) when `ref.contour_st` is empty.

- [ ] **Step 1: Write failing tests:** a valid target round-trips through `load_reference`; a JSON with a missing key, an extra key, `contour_st: []`, `contour_st: "x"`, `f0_median: "abc"`, and a truncated file each raise `BadReference` with the message above; the `match` CLI handler on a damaged reference returns the error JSON and exit code 1 (no "unexpected keyword argument", no "slice step cannot be zero"); `contour_match` with an empty `contour_st` raises `BadReference`. `f1/f2/f3` may be `None`.
- [ ] **Step 2:** Run `uv run pytest tests/test_reference.py tests/test_match.py -v`. Expected: FAIL.
- [ ] **Step 3: Implement** `load_reference` in `reference.py` (explicit key and type checks against the dataclass fields; tolerate `None` for `f1`..`f3`), use it in `cli._match`, add the empty-contour guard in `match.py`.
- [ ] **Step 4:** Run `uv run pytest`. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "fix: readable error for damaged reference targets"`.

### Task 7: Measure sidecar startup, switch only if slow (owner gate)

**Files:**
- Create: `scripts/time_sidecar.py`, `docs/notes/sidecar-startup.md`
- Modify (only if the rule says switch): `scripts/build_sidecar.py`, `electron/electron-builder.yml`, `electron/src/sidecar.ts`, `scripts/smoke_sidecar.py`

**Interfaces:**
- Produces: `scripts/time_sidecar.py` printing the cold-start times (5 runs of `dist-sidecar/analyze.exe range <1 s synthetic wav>`, each run in a fresh process, after deleting stale `_MEI*` folders it created) and their median; `docs/notes/sidecar-startup.md` recording the machine-independent method, the numbers, and the decision.

- [ ] **Step 1:** Write `scripts/time_sidecar.py` (uses `tests/synth.py` `make_tone` for the wav and the existing smoke script's exe path; asserts the exe exists with a readable message).
- [ ] **Step 2:** Build the sidecar (`uv run scripts/build_sidecar.py`) and run `uv run scripts/time_sidecar.py`. Record the five times and the median in `docs/notes/sidecar-startup.md`.
- [ ] **Step 3: Decision rule.** If the median is under 2.0 s: write "kept --onefile" in the note, commit `docs: record sidecar startup measurement`, and stop (skip Step 4). If it is 2.0 s or more: **stop and ask the owner** before switching (it changes the installer layout), then do Step 4.
- [ ] **Step 4 (only after the owner agrees):** switch `build_sidecar.py` to `--onedir` (output `dist-sidecar/analyze/analyze.exe`), change `electron-builder.yml` `extraResources` to copy `../dist-sidecar/analyze` to `sidecar/analyze`, change `getSidecarCommand` in `sidecar.ts` to `resourcesPath/sidecar/analyze/analyze.exe`, update the exe path in `scripts/smoke_sidecar.py` and `scripts/time_sidecar.py`, rebuild, run the smoke script and the timing script again, and record the new median. Commit: `perf: build the sidecar as a folder for faster starts`.

### Task 8: Privacy-clean history before going public (owner gate for the force-push)

**Files:**
- Delete: `CLAUDE.md`
- Modify: `docs/superpowers/plans/2026-11-18-voice-coach.md` and any other tracked doc that contains a local path (find them with `git grep -n -I -E "E:.{1,2}QuantumWolf|C:.{1,2}Users"` and replace each path with a generic phrase such as "the project Brain notes" or a relative path)
- Create: none in the repo (the rewrite works in a scratch clone)

**Interfaces:**
- Produces: a clean `feature/voice-coach` locally (no `CLAUDE.md`, no local paths); a rewritten copy of the history in a scratch clone whose `git log --format=%ae` contains only the GitHub no-reply address; repo-local `git config user.email` set to that address for future commits.

- [ ] **Step 1:** Get the no-reply address: `gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"'`. Set it for this repo only: `git config user.email <that address>` (do not touch global config).
- [ ] **Step 2:** Remove `CLAUDE.md` with `git rm`; fix the local-path references found by the grep above; confirm `git grep -n -I -E "E:.{1,2}QuantumWolf|C:.{1,2}Users|<personal email>"` returns nothing (the personal email is read from `git log -1 --format=%ae`, never typed into a command that is logged elsewhere). Commit: `git commit -m "chore: remove local paths and project instructions before going public"`. Note: Brain's `CLAUDE.md` pointer file is the user's convention and stays out of the public repo; add `CLAUDE.md` to `.git/info/exclude` so it is not re-committed.
- [ ] **Step 3: Dry run on a scratch clone.** Clone the repo to a new empty folder in the scratchpad directory (`git clone --no-local <repo> <scratch>/rewrite`, with LFS objects: `git lfs fetch --all` and `git lfs pull` inside it), create a mailmap mapping the personal email to the no-reply address, and run `git filter-repo --mailmap <file>` (if `git filter-repo` is not installed, use `git filter-branch --env-filter` with the same mapping; if neither works, stop and report). In the clone verify: `git log --all --format='%ae' | sort -u` shows only the no-reply address; the commit count equals the original; `git lfs ls-files` still lists `electron/resources/ffmpeg/ffmpeg.exe`; the tree at the tip is identical to the original tip's tree (`git diff <original-tip> <rewritten-tip> --stat` is empty when fetched as a second remote).
- [ ] **Step 4: Owner gate.** Report the dry-run result and ask the owner to confirm before anything is published. Only after an explicit "yes": back up the current remote branch (`git push origin feature/voice-coach:refs/heads/backup/pre-rewrite`), then force-push the rewritten history to `origin` (`--force-with-lease`), and report the new tip. If the owner says no, leave the original history untouched.
- [ ] **Step 5:** Update `docs/notes/known-issues.md` and the Brain notes (the Brain notes) with what was done and what is pending, then commit in each repo.
