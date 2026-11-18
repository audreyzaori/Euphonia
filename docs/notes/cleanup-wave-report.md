# Cleanup wave report

All seven items fixed on `feature/voice-coach`.

1. Record vs reference tone: `Singing.tsx` Record disabled while `playing`; `start()` calls `stopHearing()`; hear buttons toggle to "Stop". No unit seam (UI).
2. `practicing`: `audio/activeSet.ts` (`setActive`), `App.tsx` keeps a Set of ids (`reportPracticing`); `Singing.tsx` and `PhraseMatch.tsx` report `(useId(), active)` and report false in the effect cleanup (covers unmount mid-recording). `ReferenceImport.tsx` prop type updated. RecordButton path untouched. Test: `activeSet.test.ts`.
3. `electron/src/ipcHandlers.ts` `dropTake`: rmSync wrapped in try/catch; used by both `will-quit` and the `vc:run` finally, so neither can throw.
4. `electron/src/vcParse.ts` `isValidMelody`: numbers only, `dur_s > 0`, `start_s >= 0`, midi 0..127, 1..500 notes. Tests in `scripts/test_vc_parse.js`. `scheduleTones` in `pitchTone.ts` skips invalid notes (tested).
5. `pitchTone.ts`: pure `scheduleTones(notes)` -> `[{startS, durS, hz}]` offsets relative to first note; `playTones` takes notes and schedules at `start_s`. Tests in `pitchTone.test.ts`.
6. `analyze.py` legacy main: FileNotFoundError from `to_wav_mono` becomes a readable SystemExit (ffmpeg not found ... wav files work without it). Test: `tests/test_reference.py::test_legacy_cli_missing_ffmpeg_is_readable` (subprocess, FFMPEG_BIN pointing nowhere). The vc_analysis path (reference.py) still has its own cryptic message (separate known issue, left).
7. `recorderController.ts`: `stop()` races `s.stopped` against a 2000 ms timer; on timeout `markDropout` runs (reports only if not user-initiated) and the collected chunks are returned. Tests: two fake-timer cases in `recorderController.test.ts`.

known-issues.md: removed the four fixed parked items plus the "melody notes not validated" Task 7 line.

## Verification (all green)
uv run pytest: 30 passed, 1 skipped. dashboard-react npm test: 38 passed; npm run build ok. electron npm run build ok. scripts/test_*.js: all pass (5/5, theme tokens, vc parse). test_file_name.mjs ok. build_sidecar.py + smoke_sidecar.py: all checks passed.

## Not verified
GUI behavior, mic capture, audio playback (Stop toggle, rests audibly preserved, tone not recorded), real EBUSY on Windows quit, the ffmpeg message through the actual Electron RecordButton flow.
