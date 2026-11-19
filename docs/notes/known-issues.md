# Known issues and owner decisions (from the build review, 2026-11-18)

Deferred minor findings from per-task reviews, kept so they are not lost. Each line starts with the task that raised it.

-   Parked observation: F3 measured ~2139 vs 2600 requested on synthetic vowel (F1 730 vs 700 ok) — F3 unreliable.
- Task 5: minor (deferred): F3 shown as firm number in ReferenceImport.tsx:140-141 (measured 18% low) — drop or label rough
- Task 5: minor (deferred): target p10-p90 "range" vs take min-max "range" same label, ReferenceImport.tsx:203/211
- Task 5: minor (deferred): the legacy analyze.py path never deletes its converted temp wav on success (the vc commands do, via wav_for)
- Task 5: minor (deferred): cli.py KeyError for unknown command gives {"error":"'match'"}; use COMMANDS.get (Tasks 6/7 fill the dict)
- Task 5: minor (deferred): argparse --help/errors bypass JSON contract (cli.py)
- Task 5: minor (deferred): test_reference.py runs "analyze.py" relative to cwd; hand-split path; test_vc_parse.js needs prior electron build
- Task 7: minor (deferred): vc:setTake payload unbounded (cap ~50MB)
- Task 7: minor (deferred): take temp file survives if buildVcArgs throws or no run follows setTake
- Task 7: minor (deferred): vc:run reads/parses every melody JSON on every call (incl. reference); one bad melody breaks reference import
- Task 7: minor (deferred): vocal_range raises IndexError on empty voiced list (CLI guards it)
- Task 7: minor (deferred): mic stream not stopped on unmount mid-recording
- Task 7: minor (deferred): no octave-off test
- Task 6: minor (deferred): protocol.ts:473 .json refusal bypassable on Windows (x.json. / ::$DATA), route untested in test_protocol_paths.js; better allow-list audio extensions
- Task 6: minor (deferred): ContourChart time bases differ (user line includes silence gaps; reference contour voiced-only)
- Task 6: minor (deferred): match.py _thin keeps first not last point; empty/None contour_st -> cryptic error (guard with NoVoicedSpeech)
- Task 6: minor (deferred): no test over the 300-point DTW cap
- Task 6: minor (deferred): ipcHandlers.ts:403 take temp file not dropped if buildVcArgs throws (pre-existing pattern, also sing/range)
- Task 3: minor (deferred): RecordButton effect returns callback value implicitly + eslint-disable on deps; reduced-motion step can hide up to 39px at end; matchMedia read once; no current-position highlight (brief Step 5 mentioned; not in refinement); invalid stored wpm falls back to 120 instead of clamping
- Task 8: minor (deferred): canvas ignores devicePixelRatio; mic not released when track ends (device unplugged); aria-valuenow not clamped; hook has no test
- Task 2: minor (deferred): InputDevicePicker "Saved device not found" flashes before enumeration resolves / on failure (need loaded flag); labels stay "Microphone N" until next devicechange, empty deviceId entries could duplicate keys; <h3> inside <label> invalid, no role=status; dropout notice uses rec-error class and only shows in idle state; Singing scores partial take vs full melody without saying missed notes count; no 1001 ms boundary test, no tests for listInputDevices label fallback / get/saveDeviceId
- Task 2: observation for owner hardware test: drivers that keep the track alive sending silence won't fire `ended`.
- Task 9: minor (deferred): README Building section still says packaged app bundles ffmpeg (pre-existing contradiction with new section); README test commands assume electron build ran; electron-builder.yml line 1 points at Gyan full_build URL (pre-existing; provenance is owner's call); error-case smoke coverage is thin.

## Parked after the final review
- `pickedPath` is one shared slot for `reference` (the other four parked minors were fixed in the cleanup wave).

## Owner decisions not taken
- A vocal range profile beyond per-take low/high (the `range` command has no screen).
- Recorder block duplicated across RecordButton, Singing and PhraseMatch.
- (Decided 2026-11-18) License: GPL-3.0-or-later for this fork; upstream MIT notice kept in `LICENSE-EUPHONIA-MIT`.

## v2 deferred minors
- Headline float drift at the band edges and no edge tests.
- `headline()` counts sessions of the other kind for its 0/1 checks.
- Headlines are lowercase fragments.
- Delete aria-labels in Progress lack kind/label.
- Focus lost after Progress confirmation closes.
- A late reload can resurrect a deleted Progress entry.
- Singing trend mixes exact and own-key modes.
- Session `date` only type-checked.
- Non-integer/negative counts accepted in saved sessions.
- No rate bound on `vc:saveSession`.
- Orphan clips: if a copied reference clip cannot be removed on delete (for example it is still playing and Windows holds it), it stays in the user-data targets folder with no way to remove it from the app. A playing reference is only paused when the target becomes busy, not when Delete is pressed on an idle target.
- Even-count singing takes (like the 8-note scale) use `median_low` for the key estimate: that fixes the +/-600-cent boundary case, but it biases the estimate slightly flat, so a borderline sharp note (about +45 cents) can flip to a miss. A better estimate exists (`t0 = median_low(errs); t = t0 + median(fold(e - t0))`) but it changes the two-note edge case; owner trade-off.
- Pausing a pending reference `play()` (double click, or Practice pressed while it loads) shows a spurious "Couldn't play the reference" message (AbortError should be ignored); the Hear button is not disabled during recording, so the reference can bleed into a take on speakers.
- Noise gate: a hum that lasts more than about nine times as long as the singing (it fills over 90% of the voiced frames) is no longer gated, because the reference level is the 90th percentile; hum louder than about 20 dB below the singing is still treated as voice (the take's onset and vocal range can be wrong; use a quieter room or a closer mic); a sung note more than 20 dB below the reference level (90th percentile of voiced-frame intensities) is ignored. The gate applies to singing and range takes only; match takes and reference clips are not gated.

## Live map and guided lessons (2026-11-19)

- Live resonance is approximate and has only been validated on synthetic signals. `DEFAULT_EDGES` and `DEFAULT_WHISPER_EDGES` are synthetic; the owner needs a real-mic check before trusting the map's edges.
- Formant tracking is not used live. The live map shows pitch against resonance only.
- Weight is not on the map.
- Drills exist only for lessons 2, 3, 4 and 6. Lesson 8 (twang) is self-study for now.
- Lesson text is our own paraphrase of L's Voice Training Guide. It has not been proofread against the guide by the owner.
- The tab bar locks while a take is recording ("Stop recording to switch tabs"), so the recorder is never unmounted mid-take.
- At 390 px wide, the "upper limit" label on the lesson 3 map is clipped at the right edge ("upper limi"). Found in the Task 10 screenshots; not fixed in this task.
- The "browser prototype" toast sits over the lower part of the live map at 390 px.

### Deferred minors

- Live map plan, Task 1: comment block should list sweep numbers and note DEFAULT_EDGES are synthetic-only.
- Live map plan, Task 1: sweep test only at F2=1500; DEFAULT_EDGES synthetic-only; whisper scale handled by Task 4 ruling above.
- Live map plan, Task 2: no even-length medianOf test; exact +/-6 dB boundary untested; normalizeX(NaN) returns NaN (callers must guard); partial stored calibration discards a valid ref level.
- Live map plan, Task 3: lesson wording not checked against the live guide by anyone (reviewer lacked it); owner should proofread lessons.ts copy.
- Live map plan, Task 4: getFloatFrequencyData only called on voiced/above-gate ticks so first readings after a pause blend a stale smoothed spectrum (carry to Task 8: consider calling it every tick or lowering smoothingTimeConstant); comment at livePitch.ts:64 should say DEFAULT_EDGES vs DEFAULT_WHISPER_EDGES by resonanceVoiced. DEFAULT_WHISPER_EDGES = {-28.8,-10.1}, synthetic only.
- Live map plan, Task 5: inGoal(null hz, xBand-only goal) deviation (intended for whisper) has no test; NaN hz/x not guarded in clamp01; redundant overCap check LiveMap.tsx:152; tail may duplicate on theme change/StrictMode; pitchBand zone not clipped to capHz; getComputedStyle per redraw.
- Live map plan, Task 6: sampling effect pushes one stale frame at step change; empty <p class="cap"> in mic-distance step; no hint when dark/bright medians equal/inverted; dark median discarded if mic drops during bright.
- Live map plan, Task 7: RecordButton onRecordingChange lacks unmount cleanup; Progress/Live pitch headings dropped; lookbehind regex in TodayTab (fine in Electron Chromium); no tests for AppTabs keyboard nav; .tab-panel > section:first-child rule ineffective on Takes.
- Live map plan, Task 7: no component test for AppTabs guards; locked Home/End skip preventDefault.
- Live map plan, Task 8: reduced-motion redraw not throttled to 500 ms (tail dropped only); StrictMode double-render makes dev ema alpha ~0.5; xOnly readout says "no voice detected" while dot shows; mic stays on if LiveScreen unmounts while getUserMedia pending (inherited from LiveView); goal object recreated each render.
- Live map plan, Task 9: lessonId in App never cleared (Lessons tab reopens stale lesson); timer has no reset; rest prompt not in aria-live; h4 under h2 skips a level; timer buttons default-styled; no LessonsView test.
- Live map plan, Task 11: LiveMap text scale measured in draw effect, no ResizeObserver; no devicePixelRatio handling (pre-existing); stale LiveView comment inputDevices.ts:1; pushSample only used by its test; 390 px tab row unverified by reviewer (Task 10 screenshots must check).
