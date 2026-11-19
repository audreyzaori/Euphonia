# Round 2, step 2: live map grid, typical-voice zones and guided calibration

Status: approach approved by the owner 2026-11-19 ("sounds okay go ahead"). Step 2 of 5 (1 quick fixes, done; 2 this; 3 guided lessons; 4 star diagram; 5 note-by-note singing).

## Intent and why
On a real voice the live map is hard to read: the dot sits half off the right edge (the synthetic default edges do not fit a real mic), it is small, the canvas is low contrast, and calibration is hard to do. The owner wants a map that looks like their reference picture (a square grid, centred axes labelled Dark / Bright / Low / High, a soft blue-to-pink field) and wants typical-voice zones on it, drawn with blurred edges sized by the approximation error so they are "concise but not authoritative".

## Goals
- A grid map that reads at a glance: square grid lines, centred cross axes with arrow ends, large axis words (Dark, Bright, Low, High), a soft field from blue (dark/low) to pink (bright/high) in theme colours.
- A bigger, clearer dot plus a "recent average" ring (about the last 3 s of voiced readings), because the zones describe averages, not single moments.
- Typical-voice zones (women, men) from the reference set, placed using the owner's own calibration, with edge blur equal to the measured error and an "approximate" label.
- A guided calibration that is easy: one flow, live feedback while capturing, a result screen showing the owner's three points and the zones, redo or done.
- Settle the visual direction for the Live screen (spacing, type sizes, contrast) so later steps reuse it.

## Non-goals
- No change to the post-take Praat analysis numbers.
- No absolute claims: zones never say "you are female/male"; wording stays "typical voices, approximate".
- Star diagram, guided lessons and singing changes are later steps.

## Anti-goals
- Zones that look exact when the mapping error is large: if the error band is wider than the gap between the two zones, show the zones as one blurred band and say so, instead of two crisp shapes.
- A calibration the owner gives up on: no step may need more than one try in normal conditions; every failure says what to do next.

## Constraints from the code
- Live X today: `resonanceRaw` (dB ratio, f0-aware) normalised by `normalizeX(raw, calibration.edges ?? DEFAULT_EDGES)` in `LiveScreen.tsx`; Y is pitch on a log scale (`RANGE_HZ`, `logFraction`, `mapPoint` in `live/mapGeometry.ts`); drawing in `components/LiveMap.tsx`; calibration in `components/CalibrationPanel.tsx` and `live/calibration.ts` (`vc:calibration`, `validEdges`, `MIN_EDGE_SPAN = 5`).
- Reference data: `dashboard-react/public/reference.json`, 21 VCTK speakers (17 f, 4 m) with `pitch.mean_hz`, `pitch.sd_hz`, `formants.f2_hz` (passage-median F2, same method as takes).
- Desktop analysis: `window.euphonia.vc.setTake(audioBase64, mime)` then `vc.run([cmd, ...], token)`; allowed commands live in `electron/src/vcParse.ts` (`ALLOWED_FLAGS`) and `vc_analysis/cli.py`. Browser mode has a WASM Praat engine (`dashboard-react/src/wasm/`, `public/wasm/analysis_core.py` with `vowel_formants`).

## Approaches considered
1. **Link live brightness to F2 during calibration (chosen).** Calibration takes three short readings (dark, usual, bright), runs each through the same Praat F2 analysis used for takes, and fits a line from the live reading to F2. Zones are then placed in F2 on the owner's grid; the blur comes from the measured error.
2. Pitch zones only, X unlabelled: exact but only half the picture.
3. One fixed conversion from live brightness to F2 for everyone: no calibration, but the error is large and person-specific.

## Design

### Calibration flow (replaces the two buttons in Options)
A guided panel that opens from a clear "Calibrate" button on the Live tab, and opens by itself the first time Live is used uncalibrated (dismissable; never reopens by itself after "Not now").
1. **Mic distance.** "Speak normally for a few seconds." Live level meter with a target window; finishes on its own after 5 s of voice above the gate and stores `refLevelDb` exactly as today (the distance cue keeps working).
2. **Your darkest comfortable voice.** Read one short sentence shown on screen (own wording, mostly voiced, about 3 s) as dark and big as is comfortable. Progress ring fills only while voice is heard.
3. **Your usual voice.** Same sentence, everyday voice.
4. **Your brightest comfortable voice.** Same sentence, as bright and small as is comfortable (no strain wording).
5. **Result.** The grid with the owner's three points, the fitted zones, and the error shown as text in plain words ("zones are approximate, about ±N Hz"). Buttons: Redo (repeats steps 2-4; mic distance is kept), Done.
Rules: the audio for each capture comes from the existing recorder code (`dashboard-react/src/audio/`, `RAW_AUDIO`) recording the same mic stream that drives the live readings, and the live `resonanceRaw` samples are collected over the same window. Audio is kept only in memory until its analysis returns, then dropped (nothing saved to disk except the resulting numbers). The same captures produce both results: `edges` = live medians of the dark and bright captures (must pass `validEdges`, otherwise step 5 offers Redo with a hint), and `f2Map` from all three. If dark and bright F2 differ by less than 200 Hz, step 5 says the range was too small for zones and offers Redo; `edges` are still saved. If analysis fails, keep `edges` (today's behaviour) and say zones are unavailable.
Auto-open: only when nothing is calibrated. Someone with saved `edges` but no `f2Map` is not prompted; the map shows one caption "Recalibrate to see typical-voice zones."
Using sentences instead of sustained vowels makes the captured F2 the same kind of number as the reference set (passage median), so zones and the owner's points are comparable.

### Mapping and error
- Stored calibration gains `f2Map: { a: number; b: number; errHz: number } | null` (F2 ≈ a × raw + b) alongside the existing `refLevelDb` and `edges`; old stored values without it still load.
- `a`, `b` from a least-squares line through the three (live median raw, Praat median F2) pairs. `errHz` = the larger of (a) the fit's residual standard error and (b) half the mean of the three captures' F2 interquartile ranges, plus the slope uncertainty propagated to the middle of the map; floored at 50 Hz. The band must come from measured spread, never a constant. (Three points instead of two so slope error is measured, not assumed.)
- X axis of the map becomes F2 when `f2Map` exists: left edge and right edge are chosen to include both reference zones and the owner's three points with margin. Without `f2Map`, keep today's relative X and hide zones.

### Zones
- From `reference.json`: per gender, centre = mean of `pitch.mean_hz` (log scale) and `formants.f2_hz`; extent = ±1 SD of the speaker means on each axis (with only 4 male speakers, label "few samples"). Drawn as soft ellipses with edge blur = `errHz` on X (in pixels) and a small fixed blur on Y (pitch is exact).
- Labels: "typical women's voices (approx.)", "typical men's voices (approx.)" in small text. One merge rule (on the F2 axis only): if `2 × errHz` is at least the distance between the two zone centres, draw one band "typical voices (approx.)" instead of two shapes. This replaces any other overlap test.
- Colours: the existing zone colour rule (blue = masculine end, pink = feminine end) via `zoneColor`/`useThemeColors()`.

### Map look
- Square grid lines (faint), centred cross axes with arrow heads, axis words bold and large (Dark left, Bright right, High top, Low bottom), Hz ticks small and secondary.
- Field: a soft gradient from the blue zone colour (dark, low) to the pink zone colour (bright, high) at low opacity, so the dot and zones stay readable.
- Dot about twice today's size with a contrasting outline; the "recent average" ring is hollow; trail as today (none under reduced motion). The edge marker from step 1 stays for readings past the map.
- Readout under the map as three chips: note and Hz, brightness (left-right as words: darker / middle / brighter), and "approx. F2 N Hz" only when calibrated.

### Visual direction for the Live screen
- Spacing scale 4/8/12/16/24/32 px; type scale for screen title, section, body, caption; one card container for the map and readout; minimum text contrast 4.5:1 in every theme (check light and dark themes).
- Uses existing theme tokens; no new theme. Content discipline: standard wording, no filler labels, no emoji as icons in new UI.

## Left to the builder
- Whether F2 for a capture comes from a new sidecar command (for example `vc formants` taking the take token and returning median F2 and its quartiles) or from the browser WASM engine; desktop must work, browser mode may hide zones if simpler.
- The calibration sentence text (own wording, mostly voiced, about 3 s).
- Exact grid density, blur rendering technique, and chip styling within the visual direction above.

## Checks
- Unit tests for: the line fit and `errHz`, the zone geometry from `reference.json`, the overlap rule, loading old calibration data, F2-to-pixel mapping.
- Playwright screenshots of the Live screen (calibrated with injected stored values, and uncalibrated) at 1280 and 390 px in one light and one dark theme.
- Owner check with a real voice: calibration completes on the first try; the dot stays on the map; reading the Rainbow Passage in the usual voice puts the average ring near where the after-take F2 says.

## Addendum (2026-11-19): ordered navigation, easier to find
Owner approved the design above and asked for the GUI to be "more ordered and easier to find". Today the Takes tab is one long page mixing recording, latest-take results, reference targets, singing, trends, all recordings and the cheat sheet, and settings hide behind a gear. Proposed structure (my call, owner can correct):

| Tab | Holds | Sub-sections (small segmented control at the top of the tab) |
|---|---|---|
| Today | next lesson, "Go to Live", short note on the last session | none |
| Live | map / over time, Calibrate button, readout | none |
| Lessons | the 12 lessons | none |
| Practice | everything that records | Read aloud (passage picker, teleprompter, record a take), Singing, Match a voice (reference targets, phrase match) |
| Results | everything you look back at | Latest take (stat cards, resonance, register, insights), Trends, All takes, Saved scores (today's Progress) |
| Settings | the gear opens this tab instead of a modal | Microphone (device, mic distance, calibration), Gemini key, Appearance (theme), Data (export, delete), Help (cheat sheet) |

Rules: every tab starts with a title and one plain sentence saying what it is for; sub-section choice is remembered per tab (try/catch storage); the recording tab lock applies while Practice records; existing components move without behaviour changes; the theme toggle stays in the header. Settings becomes a tab, but the onboarding/first-run content keeps working.

## Addendum (2026-11-19): template visuals and guided dark/bright drills
Owner: "add that kind of exercise and the visualization the template had". Three parts, in order.

### A. Map in the template's style (+ simulator)
- `LiveMap` draws: faint 10x8 grid; centred cross axes with arrow heads; a soft blue radial gradient lower-left (dark, low) and pink/lavender upper-right (bright, high) as ambient background (theme colours, low opacity); axis words as now; optional faint dashed "coaching regions" (prop `regions`, only shown when calibrated): upper-left "High pitch, dark sound" and lower-right "Low pitch, very bright sound", each with a short gentle label, never the words error or wrong; fading trail of about 38 recent points; dot with a soft halo, white core and accent ring (about twice today's radius). Reduced motion: no trail, no halo animation. All text via `t()`; colours from `useThemeColors()`.
- `live/simulator.ts`: `simulate(scenario, tSec) -> { hz: number | null; x: number | null; levelDb: number }`, deterministic. Scenarios: `target` (pitch about 210 Hz, x about 0.7), `hollow` (high pitch, dark), `pressed` (low pitch, very bright), `heavy` (low, dark), `alternate` (holds about 200 Hz while x moves smoothly between 0.2 and 0.8 every 4 s), `silence`.
- Live screen: a "Simulate voice" toggle with a scenario select, clearly labelled "Simulation" while active; when on, the hook readings are replaced by the simulator and the microphone is not opened. Used for demos and screenshots.

### B. Guided drills (pure runner + panel)
- `lessons/drillRunner.ts` (pure, tested): a drill is an ordered list of steps; each step has an instruction (English, shown through `t()`), a goal `{ pitchBand?, xBand?, holdPitch? }` and `holdMs`; the drill repeats for `rounds`. `feed(steps, rounds, state, { hz, x }, nowMs) -> state` accumulates hold time while the sample meets the goal (x inside `xBand`; hz inside `pitchBand`; with `holdPitch` the pitch must stay within 1 semitone of the pitch at the start of the round); brief dropouts up to 300 ms do not reset the hold; meeting `holdMs` advances to the next step; after the last step the round counter increases; after the last round the drill is done. A hold timer step never counts when `x` or `hz` is null.
- Drills (replace the single-goal ones where listed): `darkBright` (lesson 4): step 1 "Hold one comfortable note and say a dark ooo" goal xBand [0, 0.35], hold 2000 ms; step 2 "Keep the same note and move to a bright eee" xBand [0.65, 1], holdPitch, hold 2000 ms; 3 rounds. `pitchSteps` (lesson 3): "Hold a note inside the F3 to F4 band" pitchBand 174.6 to 349.2 Hz, hold 3000 ms, 3 rounds, cap warning as today. `whisperSlide` (lesson 2, x only): "Whisper uh (dark)" xBand [0, 0.35], then "Slide to eh (bright)" xBand [0.65, 1], hold 1500 ms, 3 rounds. Lesson 6 keeps its current drill.
- `DrillPanel` (above the map in a lesson's Try it): current instruction, step markers, "Round n of N", a progress bar for the hold, done state ("Nicely done. Rest your voice for a moment.") with a Restart button; the map highlights the current step's goal region. Uncalibrated: a caption says the dark/bright positions are rough until calibrated.
- Rest and safety lines stay as they are.

### C. Why it moves: tract diagram
- Static labelled SVG `TractDiagram` (not driven by measurements): two side-view sketches, "Dark: long vocal tract, larynx low, lips rounded" and "Bright: short vocal tract, larynx a little higher, tongue forward, lips spread", with an arrow between them. Shown in lessons 2 and 4 ("Hear it"). Theme colours; accessible name and description; all text via `t()`.
- Lesson 4 text gains the four-step recipe (same note, dark ooo, bright eee, alternate) and lesson 2 keeps the whisper slide.

### Not in this addendum
Typical-voice F2 zones, the calibration wizard and the new navigation (still planned in the step 2 plan).

## Addendum 2 (2026-11-19): typical-voice zones on the grid and the star diagram
Owner: "divide the grid into its zones to see where it is typically masculine and feminine; when a clip is evaluated, give a star diagram to see it at a glance".

### D. Zones on the grid
- **Pitch bands (vertical axis), exact in Hz, available now.** `LiveMap` prop `pitchZones?: Zone[]` (the existing `PITCH_ZONES` from `src/zones.ts`: 100-145 Hz masculine end, 145-165 neutral, 165-260 feminine end): soft horizontal bands in the zone colours (`zoneColor`), blurred edges (gradient about 8 Hz wide, since population cut-offs overlap), a small right-hand label per band: "typically masculine (approx.)", "in between", "typically feminine (approx.)". Always on in Live and lesson maps; clipped to the visible range.
- **Resonance bands (horizontal axis), only with a calibration that has `f2Map`** (see the calibration wizard in the step 2 plan): vertical bands for typical women's and men's F2 from `reference.json`, blur width = the measured `errHz`; merge rule as in "Zones" above. Before that, no horizontal zones; the existing caption says why.
- Where the two overlap, shade the cell lightly (blue/blue, pink/pink, lavender for mixed). Never text such as "you are female/male"; always "typical voices, approximate".
- Honest limit recorded in the code comment and README: across different speakers the live brightness does not predict F2 (r -0.16 on 21 VCTK clips), so horizontal zones exist only through the owner's own calibration.

### E. Star (radar) diagram
- `lib/starAxes.ts` (pure, tested): `starAxes(rec, refs) -> { id, label, value: number | null, women: number | null, men: number | null }[]`, each value normalised to 0..1 where 1 is the typically feminine / healthy end, using the same ranges and zones the stat cards use (Pitch 100-260 Hz via `PITCH_ZONES`; Resonance F2 via `F2_ZONES`; Weight `h1a3c_db` via `WEIGHT_ZONES`, lighter = toward 1; Clarity HNR; Steadiness jitter, lower = toward 1; Melody `register.in_register_semitones_sd` via `MELODY_ZONES`; Phrase endings `register.phrases_landed_pct` 0-100). `women` / `men` are the means of the reference speakers of that gender on the same normalisation (null for Melody and Phrase endings: the reference clips have no phrase data). Missing metric values give `null` (axis drawn at the centre, not zero, with a "no data" note).
- `components/StarDiagram.tsx`: SVG radar, 7 axes, labelled rings (0, 0.5, 1 with "typically masculine end" to "typically feminine end" on the Pitch axis only to avoid clutter), the take as a filled polygon in the accent colour, women's and men's means as dashed polygons in the pink and blue zone colours, legend, caption "A compass, not a verdict; reference polygons are approximate (21 sample voices)". Responsive, theme colours, `role="img"` with a text summary of the values, no animation under reduced motion, all text through `t()`.
- Shown in Results / Latest take next to the stat cards, and on a reference target card after import (`ReferenceImport`), using that target's measured values.
- Optional later: overlay the previous take as a faint polygon for "how to improve" comparison.

### Order
A (running), then E (independent of the live files), then D pitch bands, then B, C, then the F2 bands with the wizard.
