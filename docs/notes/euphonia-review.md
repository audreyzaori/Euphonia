# Euphonia baseline review (fork point: upstream/main c8dcfc8)

Reviewed 2026-11-18 on Windows 11, Python 3.14 / uv 0.12, Node 24. Branch `feature/voice-coach`.

## 1. Sidecar call pattern (Tasks 5-7 follow this)

Renderer -> main -> child process, one-shot per call, no long-lived process.

- `dashboard-react/src/components/RecordButton.tsx`: `MediaRecorder` blob -> `blobToBase64` (`src/vg-bridge.ts`) -> `window.euphonia.createRecording({audioBase64, mimeType, label, note?})`.
- `electron/src/preload.ts`: `contextBridge` exposes `window.euphonia`; `createRecording` is `ipcRenderer.invoke("recordings:create", payload)`.
- `electron/src/ipcHandlers.ts`: `ipcMain.handle("recordings:create")` writes base64 to `os.tmpdir()/voicegarden-<uuid>.<ext>` (ext from mimeType; webm for MediaRecorder), calls `runAnalyze`, deletes the temp file in `finally`.
- `electron/src/sidecar.ts` `runAnalyze()`: `spawn(cmd, args, {cwd, env})`.
  - Dev: `uv run analyze.py <tmpfile> --label <l> [--note <n>] --output-root <userData>` with cwd = repo root.
  - Packaged: `resources/sidecar/analyze[.exe]` (PyInstaller, `scripts/build_sidecar.py`) with the same args.
  - Env: `PYTHONIOENCODING=utf-8` (required, see section 6), `FFMPEG_BIN` when packaged.
- Output does NOT come back over stdout. `analyze.py` writes `<userData>/recordings.json`, `audio/NNN.ext`, `analysis/<id>.json`; stdout is human text only; the promise resolves on exit 0 and rejects with stderr on non-zero. The renderer then calls `onRecorded()` and reloads recordings.json.
- Other IPC channels: `recordings:delete|deleteAll|export`, `updates:install` and `updates:status` (event), `settings:getStatus|setKey|clearKey`, `insights:get|generate|regenerateWithGemini`, `theme:set` (send).
- Implication for new subcommands: `analyze.py` is a flat argparse CLI (positional `audio`, `--backfill`, no subparsers). New subcommands need a first-arg dispatch (chosen) that keeps the legacy form working, or argparse subparsers. A subcommand that must return data should print JSON on stdout, and `sidecar.ts` needs a variant that captures stdout (today `runAnalyze` returns `Promise<void>`). Add the matching `ipcMain.handle`, `preload.ts` entry and `window.euphonia` typing.

## 2. Pitch and formants (`analyze.py`, 692 lines, single file)

- Constants (lines ~73-80): `PITCH_FLOOR = 75.0`, `PITCH_CEILING = 500.0`, `FORMANT_CEILING = 5500.0`, `DEFAULT_REGISTER_FLOOR = 130.0`.
- Pitch: `analyze()` calls `To Pitch` with `PITCH_FLOOR, PITCH_CEILING`; the same constants feed `spectral_weight`, `analyze_register` (`sound.to_pitch(0.01, ...)`), `To PointProcess`, `To Harmonicity`, and `To Intensity` (minimum pitch 75).
- Formants: `vowel_formants()` uses `To Formant (burg)` (5 formants, 25 ms window), vowel-nucleus gated (voiced and within 10 dB of loudest), measured at 5500 and 5000 Hz ceilings, picks the tighter F2. `spectral_weight` does Iseli-Alwan corrected H1*-A3* with a separate Burg pass. Result: single F1/F2/F3 medians per recording, not a track.
- **FLAG: the 500 Hz ceiling is far too low for singing (needs ~1100+).** Verified: a 3 s synthetic tone sweeping 220 -> 900 Hz returned `max_hz` 527 and mean 342 (true mean ~680). Later tasks must make floor/ceiling parameters (CLI args) rather than reuse the constants, and must not change defaults for the legacy analyze path without re-checking existing metrics. The register floor, zones (`dashboard-react/src/zones.ts` and `electron/src/zones.ts`, duplicated) and reference set are tuned for speaking voice.
- Whole-file metrics only; the only per-frame data is `analysis/<id>.json` detail from `analyze_register`.

## 3. Recording storage and capture

- Desktop: `app.getPath("userData")` (`electron/src/paths.ts`) holds `recordings.json`, `audio/`, `analysis/<id>.json`, `analysis/<id>-insight.json`, `gemini-key.enc`, `theme.json`. A legacy-dir migration (`migrateUserDataIfNeeded`, from `euphonia-electron`) exists; keep it. The dev CLI without `--output-root` writes repo-root `recordings.json` (a sample file is committed) and mirrors into `dashboard-react/public/`.
- The renderer reads these via a custom protocol (`electron/src/protocol.ts`, path-traversal guarded and tested).
- Browser mode (GitHub Pages): IndexedDB `euphonia-browser` v2 (`dashboard-react/src/browser/db.ts`; stores recordings, audio, insights, details). Analysis runs client-side with Pyodide plus a parselmouth wasm wheel (`dashboard-react/src/wasm/pyodideEngine.ts`, `browser/browserBridge.ts`; `installBridge.ts` installs a `window.euphonia` shim). **New analyze.py subcommands do not exist in browser mode unless ported into Pyodide**; decide per task whether browser mode is in scope.
- Record button: `RecordButton.tsx` uses `getUserMedia({audio: true})` (default constraints, so echo cancellation, noise suppression and AGC stay ON, which distorts pitch and level analysis; disable them for singing) and `new MediaRecorder(stream)` with no mimeType (Chromium gives webm/opus). Non-wav input is converted to mono 44.1 kHz wav by ffmpeg in `analyze.py::to_wav_mono`. Free-text label input, start/stop button, no fixed duration.

## 4. Tests and audits

| Script | Run | Result |
| --- | --- | --- |
| `scripts/test_analyze_paths.py` | `uv run scripts/test_analyze_paths.py` | PASS |
| `scripts/test_protocol_paths.js` | `node scripts/test_protocol_paths.js` | PASS (5/5) |
| `scripts/test_theme_tokens.js` | `node scripts/test_theme_tokens.js` | PASS |
| `scripts/audit_responsive.mjs` | needs `vite preview`, Playwright browsers, and a junction `scripts/node_modules` | NOT RUN (needs a browser download) |
| `screenshot_themes.mjs`, `build_reference_set.py`, `seed_sample_data.mjs`, `build_sidecar.py` | utilities, not tests | not run |

- pytest: NOT set up (not in `pyproject.toml`; `uv run pytest` fails with "program not found"). Existing Python tests are plain-assert scripts with `__main__` runners. Add `pytest` to the dev dependency group.
- vitest: NOT set up (in neither package.json). `dashboard-react` scripts are only `dev`, `build`, `preview`.
- Builds: `uv sync` OK; `dashboard-react` `npm install` and `npm run build` (tsc -b + vite) OK; `electron` `npm install` and `npm run build` (tsc -b) OK. npm reported audit warnings in electron (not investigated).

## 5. Verified vs not verified

- Verified headlessly: analyzer CLI on a generated 3 s wav with `--output-root` (exit 0, writes recordings.json/audio/analysis); dashboard and Electron main-process TypeScript compile.
- NOT verified: launching the Electron window, 10 s microphone recording, the IPC round trip, Pyodide browser mode. No interactive GUI or microphone is available to this agent.
- Prerequisites: uv 0.12.23, node 24.14.1 and npm present. **ffmpeg is NOT installed** (not on PATH). The dev Electron path needs it for MediaRecorder webm output, so recording in dev fails until ffmpeg is installed; wav input does not need it.

## 6. Quality concerns

- `analyze.py` prints emoji; run without `PYTHONIOENCODING=utf-8` on Windows it crashes with `UnicodeEncodeError` (reproduced). Electron sets the variable; any new spawn site or test must too, or new subcommands should avoid emoji or reconfigure stdout.
- `runAnalyze` returns void and surfaces only stderr text; there is no structured result channel. `analyze.py` mixes DSP, I/O and CLI in one 692-line module.
- Duplication: zones in two places; browser vs desktop analysis and insight paths; `test_protocol_paths.js` copies `resolveWithinBase` instead of importing it.
- Tests are thin: path and theme smoke tests only, none on the DSP numbers.
- Each `uv run` spawn pays interpreter plus parselmouth import startup; fine per recording, not for live use. The live pitch view should run in the renderer (Web Audio), not spawn the sidecar per frame.
- Code is readable and commented with reasoning; the Electron side has sensible hardening (path-traversal check, type-checked theme IPC, contextBridge). No blocker found.

## Decision

**GO.** The fork is a sound base: it builds cleanly, existing tests pass, the sidecar pattern (IPC -> spawn `analyze.py` -> files in userData) is simple and extendable, and parselmouth is already wired in. Required adjustments, not blockers: make pitch floor/ceiling configurable (500 Hz is too low for singing), dispatch on `sys.argv[1]` (chosen over argparse subparsers; the legacy form stays untouched) and add a stdout-JSON variant of `runAnalyze`, set up pytest/vitest, install ffmpeg for dev recording, and decide whether browser (Pyodide) mode is out of scope for new features.

## Final status (Voice Coach, Task 9)

Verified automatically: `uv run pytest`, `dashboard-react` `npm test` and `npm run build`, electron `npm run build`, all `scripts/test_*`, and the frozen sidecar (`uv run scripts/smoke_sidecar.py`: `reference`, `match`, `sing`, `range`, error exits and the legacy `--output-root` run, with PYTHONIOENCODING unset). `vc_analysis` is collected via `--collect-submodules`; `melodies/` ships as `resources/melodies` (matches `getMelodiesDir`).

Not built: the installer needs a static `ffmpeg.exe` at `electron/resources/ffmpeg/ffmpeg.exe` (now committed via Git LFS: ffmpeg 9.0.2 essentials from gyan.dev, supplied by the owner; also required at runtime for webm takes; installer still not built).

Update 2026-11-18: takes now record unprocessed audio (echo cancellation, noise suppression and auto gain off, as in the live view), so loudness/shimmer baselines differ from older takes.

Pending owner verification (needs GUI, mic, A50 headset): pick the device in Settings; record 10 s; switch the headset off mid-take and check the "kept N seconds" message and the partial take; a take cut under 1 s; unplugged saved device; singing the scale; live view; reference import and phrase match with a real clip; teleprompter feel; install the packaged app and run it offline with no Gemini key.
