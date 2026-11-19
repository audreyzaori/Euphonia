# Live resonance/pitch map + guided lessons — design

Status: draft for owner approval (2026-11-19). Nothing is built yet.

## Intent and why

The owner trains voice feminization at a desk and finds the current live screen hard to use. Two things are wanted:

1. A friendlier UI, with a live mode that shows the voice as one dot on a 2D map: resonance (dark to bright) on X, pitch (low to high) on Y. The resonance-coach video the owner shared makes the point that the two are independent, and the best practice is to hold one pitch and move resonance (and the reverse).
2. Guided lessons built on L's Voice Training Guide (rentry.co/Lsguide: 12 sections in 4 levels, roughly a month per level, moving on before mastery is fine). Selene Archive (selenearchive.github.io) is the ear-training library: clips and samples the lessons link to.

Rule from the owner: lessons the app can measure get a live drill; lessons it cannot measure are theory plus videos/clips for self-study.

## Goals

- A live map screen that makes "pitch and resonance are separate dials" visible.
- A lesson path (4 levels, 12 lessons) that opens on the next suggested lesson and never locks anything.
- Measurable lessons have a drill on the live map with a goal zone. Others show theory and links.
- Safety limits from the guide are built in (F4 ceiling, rest prompts).

## Non-goals

- No bundling or copying of Selene clips or L's text. Link out; lesson text is our own short paraphrase with credit and a link.
- No new recording or saving from live drills (the live view says nothing is recorded; keep it that way).
- No measuring of larynx height, nasality, tongue position or throat closure.
- No restyle with the frontend-design skill's locked styles; the existing theme system stays.
- No medical claims.

## Anti-goals (failure even if it works)

- A dot that drifts sideways when only pitch changes. That teaches the wrong lesson.
- A number or zone presented as a verdict. Keep "compass for your ear" wording.
- Pushing strain: any lesson that nudges pitch above F4 or past tiredness.

## Constraints from the code today

- [LiveView.tsx](../../../dashboard-react/src/components/LiveView.tsx) already shows a pitch trace over ~10 s, target bands (zones or a reference clip's p10-p90), speech/singing range, and a brightness bar.
- Brightness today is `spectralCentroid` from [livePitch.ts](../../../dashboard-react/src/live/livePitch.ts), and the screen itself says it shifts with pitch and loudness. That is the main risk for the X axis.
- Pitch uses an FFT of 4096 and a pitch detector; unvoiced frames give `hz = null` and the view shows "no voice detected".
- WASM modules exist under `dashboard-react/public/wasm` (`vowel_formants`, `spectral_weight`, `clean`) and the sidecar does post-take Praat analysis.
- Reference targets, phrase match and the teleprompter already exist and are reused, not rebuilt.
- GPL-3.0 project. External links open outside the app.

## Approaches considered

1. **Exercises as targets on the live map (chosen).** A lesson = a short card plus a goal zone on the map. Reuses live view and target bands; lessons can ship one at a time.
2. **Fixed level path with unlocks and tracked progress.** More motivating, heavier, and contradicts the guide's own "move on before mastering".
3. **Ear training only (clips and quizzes).** Cheapest, but never uses the owner's own voice.

Chosen: 1, with the guide's 4 levels as a suggested order (a light version of 2, no locks). Option 3's clip links become the "Hear it" step of each lesson.

## Decisions made with the owner

- L's guide is the lesson spine; Selene is the clip library.
- First version covers all 12 lessons as cards; only measurable ones get live drills; the rest are theory plus links for self-study.

## Design

### Lesson card (3 steps)
1. **Hear it:** 2-4 sentence explanation (own words, credited) and links to matching Selene sections/clips or other videos.
2. **Try it:** only for measurable lessons: opens the live map with that lesson's goal zone.
3. **Use it:** the guide's homework as a short routine (what, how often) with a simple timer and rest prompt.

### Lesson list (my mapping; builder confirms feasibility)
| # | Lesson | Mode |
|---|---|---|
| 1 | Inspiration (pick reference voices) | self-study; links to existing reference targets |
| 2 | Vocal tract length (whisper siren) | drill: whispered slide, X axis only, no pitch |
| 3 | Pitch | drill: hold F3-F4 band (about 175-349 Hz), warn above F4 |
| 4 | Resonance | drill: hold a pitch in band, push dot toward bright |
| 5 | Open quotient | self-study (guide uses an external spectrogram app) |
| 6 | Intonation | drill: pitch contour and the range used |
| 7 | Articulation | self-study; links to existing phrase match |
| 8 | Vocal twang | drill only if the spike shows a reliable band-energy cue above about 1000 Hz; otherwise self-study |
| 9 | Throat closure | self-study |
| 10 | Exploration (mantra phrases) | self-study; phrases usable in the teleprompter |
| 11 | Polishing | self-study; existing reference targets and phrase match |
| 12 | Performance | self-study checklist of the guide's 7 stages |

Not carried over: the guide's swallow-and-hold technique (the guide itself calls it outdated and potentially harmful).

### Live map
- One large map. X: dark to bright. Y: low to high pitch (log scale, as today). Dot plus short fading tail. Soft zone labels in plain words. Goal zone drawn per lesson.
- The X value must change little when only pitch changes. This is the acceptance criterion for the map.
- Weight/softness stays a small side gauge, not a third axis.
- Existing pitch-over-time trace stays available as a second view (needed for intonation).

### Calibration (owner request: mic distance; plus own-voice edges)
- **Mic distance:** a Settings step, "Set your mic distance". The owner speaks normally for about 5 s at the distance they will use; the app stores that level as the reference. Live view then shows a small level cue ("a bit close / good / a bit far") and ignores frames that are too quiet. Reason: loudness and the close-mic bass boost both change the brightness reading, so a stable distance keeps the dot honest. Stored as a local preference; nothing recorded.
- **Own-voice edges:** a 10 s "say it dark, then bright" step sets the left and right edges of the map, so the map compares the owner to themselves, not to an absolute scale.
- Both are optional and skippable; the map works with defaults and says "uncalibrated".

### Keeping the X reading honest (decided)
1. Lesson drills count the dot only while pitch is inside the lesson's band; it dims outside it (this is the coach's hold-one-pitch method).
2. Calibration above (distance and edges).
3. First build task is a spike with a pass bar fixed in advance: compare centroid, spectral weight and a formant estimate on a pitch-only sweep versus a resonance-only change; pick the measure least affected by pitch alone (formant tracking may fail at higher pitch). Fallback: current centroid, labelled approximate.
4. The after-take F2 stays the number to trust; the live dot is a compass.

### Friendlier UI (from a Playwright look at today's screen)
Problems seen: one 2,100 px scroll with Live pitch buried fourth; "record a take" and "listen live" look like the same thing; tiny unlabeled pickers ("band", "range"); a chart with coloured stripes and no labels; a near-invisible brightness bar whose caption reads as part of the chart; mixed centered/left alignment.
- Navigation: tabs (or a side menu) instead of one long scroll: Today, Live, Lessons, Takes, Progress. Live map is the home screen.
- One plain Start button for live; a short line saying live does not record, while Takes does.
- Labelled axes with words ("darker / brighter", "lower / higher") and Hz as secondary; stripes get a legend or are replaced by a named goal zone.
- Range and band pickers move under an "Options" section; plain-language labels; no jargon like "centroid".
- "Today" shows the next suggested lesson and one button.
- Consistent alignment and widths; the engine-loading notice does not cover content.
- Keep reduced-motion handling, screen-reader announcements and the existing themes.

### Safety
- F4 ceiling warning on pitch lessons; rest-and-water prompt after a set practice time (builder picks the length); a one-line "stop if it hurts or you get hoarse" note. No medical advice.

## Left to the builder
- Which X-axis measure to use. Spike first: record the same pitch sweep and a resonance-only change; compare centroid, `spectral_weight` and formant-based values (`vowel_formants`); pick the one least affected by pitch alone. Fallback: the current centroid, labelled approximate.
- Whisper handling (no pitch): confirm the X reading works on unvoiced frames.
- Whether twang (lesson 8) is reliable enough for a drill.
- Where lesson-done marks live (simplest store; live drills save nothing).
- Exact link targets (Selene section pages preferred over single clips, which may move) and how links open from Electron.
- Rest prompt timing, exact card copy, layout details.

## Open items
- Approved by the owner on 2026-11-19 ("looks alright") with the mic-distance calibration added.
- Playwright check was of the browser build; the desktop-only cards (Reference targets, Singing, Progress) were not seen. Screenshot them with sample data before finalising the tab layout.
- Copy review: the paraphrased lesson text should be read by the owner before release.
