# Voice Coach Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fork Euphonia and add a teleprompter, reference-clip targets with phrase matching, singing scoring and vocal range, and a live pitch/brightness view.

**Architecture:** Keep Euphonia's record → analyze → dashboard flow. New analysis lives in a new Python package `vc_analysis/` (Praat via parselmouth), exposed to the Electron app as new subcommands of the existing `analyze.py` sidecar, returning JSON. New UI lives in `dashboard-react/src/`. The live view runs in the renderer (JavaScript) with a lighter analysis than the post-take Praat pass. The browser/WASM build is not extended (desktop only).

**Tech Stack:** Python 3 + parselmouth + numpy (uv, pytest), TypeScript/React/Vite (vitest), Electron, `pitchy` (MIT) for live pitch.

**Spec:** `docs/superpowers/specs/2026-11-18-voice-coach-design.md`

## Global Constraints

- Windows 11 desktop; Astro A50 headset mic; offline; data stays local.
- Praat/Parselmouth are GPL: do not publish the repo or a build until the owner decides the license.
- No dB SPL / calibrated loudness claims.
- Numbers are framed as a compass against the user's own baseline, never an absolute "sounds female" score (keep Euphonia's tone and its zone-color convention in `ARCHITECTURE.md`).
- Reference audio is local files supplied by the user; commit no downloaded clips.
- Gemini insights stay (optional); the app must work with no API key.
- Post-take Praat numbers are the reliable ones; live numbers are labeled as approximate.

## Review Focus

- Silence, muted mic, or a take with no voiced frames: clear message, no crash, no NaN in the UI.
- Reference clip that is stereo, mp3/m4a, a different sample rate, very short, or mostly noise/music: converted via ffmpeg, or rejected with a reason.
- Singing above speech range (soprano notes over 600 Hz): pitch ceiling must not halve the note (octave error).
- A50 disconnects or sleeps mid-recording: partial take is kept and the user is told.
- Teleprompter with a long passage, 0 words-per-minute, or the user pausing: no scroll past the end, no divide-by-zero.

---

## Execution

Run subagent-driven: one implementer subagent per task, then a task review. Each implementer writes all of its own code (no `delegar` split). Hardware steps (A50 capture in Tasks 2 and 8, installer walkthrough in Task 9) are finished to automated checks only and logged as "pending owner verification". Order: 1 → 4 → (5, 7) → 6 (needs 5); 3 and 8 are UI-only and can follow Task 1 at any time.

**Findings from Task 1 that bind later tasks:**
- `analyze.py` has one positional `audio` argument and no subparsers, and `PITCH_CEILING = 500.0`. New commands are dispatched in `main()` on `sys.argv[1]` (`reference`, `match`, `sing`, `range`) to `vc_analysis/cli.py` before argparse runs. They print one JSON object on stdout.
- The existing sidecar call returns nothing to the app (`runAnalyze` returns void), so Task 5 adds the JSON-returning path in `electron/src` (function `runVcCommand(args: string[]): Promise<unknown>` and an IPC channel `vc:run`), and Tasks 6 and 7 reuse it.
- The browser/Pyodide build does not get the new commands (desktop only).
- `ffmpeg` may be missing on the dev machine; wav input must work without it.

---

### Task 1: Fork baseline and code review gate

**Files:**
- Create: `docs/notes/euphonia-review.md`
- Modify: repo root (git init, upstream remote)

**Interfaces:**
- Produces: the repo layout every later task builds on; a go/no-go decision.

- [ ] **Step 1:** In `e:\QuantumWolf\Voice-Coach`, `git init`, add remote `upstream` = `https://github.com/Yuuzulight/Euphonia.git`, fetch, and check out `upstream/main` as branch `main` (existing `docs/` and `CLAUDE.md` must survive; stop and resolve if checkout refuses).
- [ ] **Step 2:** Build and run the desktop app in dev per upstream README ("Building the desktop app"): `uv sync`, `cd dashboard-react && npm install && npm run build`, then run Electron. Expected: app opens; record 10 s, analysis appears.
- [ ] **Step 3:** Run every existing test/audit script under `scripts/` and `uv run pytest` if present. Record which pass.
- [ ] **Step 4:** Read `analyze.py`, `electron/src/` (IPC and sidecar call pattern), `dashboard-react/src/metrics.ts`, `types.ts`. Write `docs/notes/euphonia-review.md`: how the sidecar is called, where pitch and formants are computed, what the pitch floor/ceiling are, quality concerns, and a **go / no-go**. No-go means stop and write a replacement plan using approach 2 in the spec.
- [ ] **Step 5:** Commit: `git commit -m "chore: fork Euphonia baseline and review notes"`.

### Task 2: A50 capture on Windows and dropout handling

**Files:**
- Modify: `dashboard-react/src/components/RecordButton.tsx`
- Create: `dashboard-react/src/audio/inputDevices.ts`
- Test: manual (hardware)

**Interfaces:**
- Produces: `listInputDevices(): Promise<{deviceId: string; label: string}[]>`; `RecordButton` accepts a selected `deviceId`.

- [ ] **Step 1:** Implement `listInputDevices` with `navigator.mediaDevices.enumerateDevices()` filtered to `audioinput`; add a device dropdown in Settings, persisted in `localStorage` key `vc:inputDevice`.
- [ ] **Step 2:** In `RecordButton.tsx`, pass the chosen `deviceId` in `getUserMedia`, and handle `track.onended`: stop recording, keep the partial audio, show "headset disconnected, kept N seconds".
- [ ] **Step 3:** Verify with the A50: pick it, record 10 s, confirm it analyzes. Then switch the headset off mid-take: partial take is saved and the message shows.
- [ ] **Step 4:** Commit: `git commit -m "feat: input device picker and dropout handling"`.

### Task 3: Teleprompter

**Files:**
- Create: `dashboard-react/src/phrases.ts`, `dashboard-react/src/components/Teleprompter.tsx`, `dashboard-react/src/lib/scroll.ts`
- Modify: `dashboard-react/package.json` (add vitest), `dashboard-react/src/App.tsx` (mount next to the record button)
- Test: `dashboard-react/src/lib/scroll.test.ts`

**Interfaces:**
- Produces: `scrollOffsetPx(elapsedMs: number, wordsPerMinute: number, wordCount: number, totalHeightPx: number, viewportPx: number): number`; `PHRASES: {id: string; title: string; text: string}[]` (first entry: Rainbow Passage); `<Teleprompter phrase wpm running />`.

- [ ] **Step 1: Write the failing tests**
```ts
test('starts at 0', () => expect(scrollOffsetPx(0,120,100,1000,400)).toBe(0))
test('halfway through reading is halfway through scrollable height', () =>
  expect(scrollOffsetPx(25000,120,100,1000,400)).toBeCloseTo(300)) // 100 words at 120wpm = 50s
test('clamps at end', () => expect(scrollOffsetPx(999999,120,100,1000,400)).toBe(600))
test('zero wpm does not divide by zero', () => expect(scrollOffsetPx(5000,0,100,1000,400)).toBe(0))
test('short text never scrolls', () => expect(scrollOffsetPx(5000,120,10,300,400)).toBe(0))
```
- [ ] **Step 2:** Run `npx vitest run src/lib/scroll.test.ts`. Expected: FAIL (not defined).
- [ ] **Step 3:** Implement `scrollOffsetPx` in `scroll.ts` (linear progress = elapsed / (wordCount/wpm minutes), clamped, scrollable = max(0, total − viewport)).
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Build `Teleprompter.tsx`: large text, current-position highlight, wpm slider (60–200, default 120), phrase picker from `PHRASES`; scroll starts when recording starts and pauses when the user pauses. Verify by eye in the app.
- [ ] **Step 6:** Commit: `git commit -m "feat: teleprompter"`.

### Task 4: Analysis package: pitch, test fixtures

**Files:**
- Create: `vc_analysis/__init__.py`, `vc_analysis/pitch.py`, `tests/synth.py`, `tests/test_pitch.py`
- Modify: `pyproject.toml` (add pytest dev dependency)

**Interfaces:**
- Produces: `F0Track` (dataclass: `times: list[float]`, `hz: list[float | None]`, `None` = unvoiced); `extract_f0(path: str, floor: float = 75.0, ceiling: float = 1100.0) -> F0Track`; test helpers `make_tone(path, hz, secs=1.0, sr=16000)` and `make_vowel(path, f0, formants: tuple[float,float,float], secs=1.0, sr=16000)` (pulse train through three resonators).

- [ ] **Step 1: Write failing tests** in `tests/test_pitch.py`:
```python
def test_tone_220(tmp_path):
    p = tmp_path/"t.wav"; make_tone(str(p), 220)
    hz = [h for h in extract_f0(str(p)).hz if h]
    assert abs(statistics.median(hz) - 220) < 3
def test_soprano_880_not_halved(tmp_path):   # review focus: octave error
    p = tmp_path/"t.wav"; make_tone(str(p), 880)
    hz = [h for h in extract_f0(str(p)).hz if h]
    assert abs(statistics.median(hz) - 880) < 10
def test_silence_all_unvoiced(tmp_path):
    p = tmp_path/"s.wav"; make_tone(str(p), 0)   # hz=0 writes silence
    assert all(h is None for h in extract_f0(str(p)).hz)
```
- [ ] **Step 2:** `uv run pytest tests/test_pitch.py -v`. Expected: FAIL (import error).
- [ ] **Step 3:** Implement `extract_f0` with `parselmouth.Sound(path).to_pitch(pitch_floor=floor, pitch_ceiling=ceiling)`. Do not reuse `analyze.py`'s `PITCH_CEILING = 500.0` (it halves notes above 500 Hz); take the ceiling as an argument. Implement the synth helpers.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "feat: vc_analysis pitch extraction"`.

### Task 5: Reference targets

**Files:**
- Create: `vc_analysis/reference.py`, `tests/test_reference.py`
- Create: `vc_analysis/cli.py` (dispatch for `reference <path> --label <text>`, JSON on stdout)
- Modify: `analyze.py` (`main()` hands off to `vc_analysis.cli` when `sys.argv[1]` is a new command); `electron/src` (add `runVcCommand` and IPC `vc:run`)

**Interfaces:**
- Consumes: `extract_f0`, `make_tone`, `make_vowel`.
- Produces: `ReferenceTarget` (dataclass: `id: str`, `label: str`, `f0_median: float`, `f0_p10: float`, `f0_p90: float`, `f1: float`, `f2: float`, `f3: float`, `contour_st: list[float]` semitones relative to the median); `build_reference(path: str, label: str) -> ReferenceTarget`; `class NoVoicedSpeech(Exception)`.

- [ ] **Step 1: Write failing tests:**
```python
def test_pitch_stats(tmp_path): # tone 200 Hz -> f0_median within 3, p10 <= median <= p90
def test_formants(tmp_path):    # make_vowel(f0=180, (700,1200,2600)) -> f1 within 15% of 700
def test_silence_raises(tmp_path):  # pytest.raises(NoVoicedSpeech)
@pytest.mark.skipif(shutil.which('ffmpeg') is None, reason='needs ffmpeg')
def test_stereo_mp3_input(tmp_path):# stereo 44.1 kHz mp3 made with ffmpeg from a tone -> median within 3
```
- [ ] **Step 2:** Run `uv run pytest tests/test_reference.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement `build_reference`: convert any input with the existing `to_wav_mono` in `analyze.py`; use percentiles of voiced F0; formants via the existing `vowel_formants(sound, pitch)` (it tries two formant ceilings) and take the median F1–F3; use `hz_to_st` for semitones; raise `NoVoicedSpeech` if fewer than 1.0 s voiced.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** UI: "Import reference clip" button in `dashboard-react/src/components/ReferenceImport.tsx` (file picker → IPC to the new subcommand → store JSON under the app's user-data folder). List saved targets; show target F0 range and formants beside the latest take's metrics. Verify with a real local clip.
- [ ] **Step 6:** Commit: `git commit -m "feat: reference targets"`.

### Task 6: Phrase matching

**Files:**
- Create: `vc_analysis/match.py`, `tests/test_match.py`
- Modify: `vc_analysis/cli.py` (command `match <take> --reference <json>`, JSON on stdout; reuse `runVcCommand`), `dashboard-react/src/components/ContourChart.tsx` (overlay reference contour)

**Interfaces:**
- Consumes: `F0Track`, `ReferenceTarget`.
- Produces: `ContourMatch` (dataclass: `offset_semitones: float`, `shape_error_semitones: float`); `contour_match(user: F0Track, ref: ReferenceTarget) -> ContourMatch` (median-center both, dynamic time warping, mean absolute semitone distance).

- [ ] **Step 1: Write failing tests:** identical contour gives `shape_error_semitones < 0.1`; the same contour shifted +12 semitones gives `offset_semitones ≈ 12` and `shape_error_semitones < 0.1`; the same contour played 1.3× slower gives `shape_error_semitones < 0.5`; user track all unvoiced raises `NoVoicedSpeech`.
- [ ] **Step 2:** Run `uv run pytest tests/test_match.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement `contour_match` with a small DTW over voiced frames converted to semitones.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** UI: a "hear the reference" play button (copy the imported clip into the app's user-data folder in Task 5 and store its path in the target JSON); after recording a phrase with a reference chosen, show the two contours overlaid plus the offset in plain words ("about 3 semitones lower than the reference"). Verify by eye.
- [ ] **Step 6:** Commit: `git commit -m "feat: phrase contour matching"`.

### Task 7: Singing scoring and vocal range

**Files:**
- Create: `vc_analysis/singing.py`, `tests/test_singing.py`, `dashboard-react/src/pages/Singing.tsx`, `melodies/scale.json`
- Modify: `vc_analysis/cli.py` (commands `sing <take> --melody <json>` and `range <take>`; reuse `runVcCommand`)

**Interfaces:**
- Consumes: `F0Track`, `extract_f0`.
- Produces: `Note` (dataclass: `start_s: float`, `dur_s: float`, `midi: float`); `NoteResult` (dataclass: `note: Note`, `median_cents_error: float | None`, `hit: bool`); `score_notes(track: F0Track, notes: list[Note], tolerance_cents: float = 50.0) -> list[NoteResult]`; `vocal_range(track: F0Track) -> tuple[float, float]` (5th and 95th percentile of voiced Hz). Melody file format: JSON list of `{start_s, dur_s, midi}`.

- [ ] **Step 1: Write failing tests:** a track at 440 Hz scored against `Note(0,1,69)` gives error ≈ 0 and `hit=True`; at 440×2^(80/1200) Hz gives error ≈ 80 and `hit=False`; a note window containing only unvoiced frames gives `median_cents_error=None, hit=False`; `vocal_range` on a track spanning 200–880 Hz returns values within 5% of the 5th/95th percentiles.
- [ ] **Step 2:** Run `uv run pytest tests/test_singing.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement `score_notes` (median cents error over voiced frames in each note's window) and `vocal_range`. Use `ceiling=1100` when extracting singing takes.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** UI `Singing.tsx`: pick a melody, show the note list as large text (teleprompter style), record, then show per-note cents error and a range readout converted to note names. Ship `melodies/scale.json` (a C major scale). Verify by singing it.
- [ ] **Step 6:** Commit: `git commit -m "feat: singing scoring and vocal range"`.

### Task 8: Live view

**Files:**
- Create: `dashboard-react/src/live/livePitch.ts`, `dashboard-react/src/live/livePitch.test.ts`, `dashboard-react/src/components/LiveView.tsx`
- Modify: `dashboard-react/package.json` (add `pitchy`)

**Interfaces:**
- Produces: `hzToCents(hz: number, refHz: number): number`; `spectralCentroid(magnitudes: Float32Array, sampleRate: number): number` (Hz); `useLivePitch(stream: MediaStream | null): { hz: number | null; centroidHz: number | null; clarity: number }` (about 20 updates per second; `hz` null when clarity < 0.8).

- [ ] **Step 1: Write failing tests:** `hzToCents(440, 440) === 0`; `hzToCents(466.16, 440)` ≈ 100 (±0.5); `spectralCentroid` of a spectrum with all energy in one bin returns that bin's frequency; an all-zero spectrum returns 0 and no NaN.
- [ ] **Step 2:** Run `npx vitest run src/live`. Expected: FAIL.
- [ ] **Step 3:** Implement the two pure functions, then `useLivePitch` using an `AnalyserNode` and `pitchy`'s `PitchDetector`.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** `LiveView.tsx`: large current pitch with its range target band (from the saved reference or default), a scrolling pitch trace, and a brightness bar labeled "approximate, check after the take." Verify with the A50: sustain a note and watch it track; stay silent and see "no voice detected."
- [ ] **Step 6:** Commit: `git commit -m "feat: live pitch and brightness view"`.

### Task 9: Package and smoke test

**Files:**
- Modify: `README.md` (what this fork adds; license TBD note), `docs/notes/euphonia-review.md` (final status)

- [ ] **Step 1:** Rebuild the sidecar with the new `vc_analysis` package included (`uv run scripts/build_sidecar.py`) and confirm `dist-sidecar/analyze.exe reference`, `match`, `sing` and `range` run.
- [ ] **Step 2:** Build the installer (`electron-builder`), install it, and walk through: teleprompter + record, import a reference, match a phrase, sing the scale, live view. Expected: all work offline with no Gemini key.
- [ ] **Step 3:** Update Brain `E:\QuantumWolf\Brain\projects\Voice-Coach\` with decisions made and the license status; commit there.
- [ ] **Step 4:** Commit: `git commit -m "chore: package and document"`.
