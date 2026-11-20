# UI redesign: CSS and component hand-off

Source of truth for looks: the Design canvas "Voice Coach UI" (https://claude.ai/artifact/Dyby3gE8kamJpVmrwKqfoL, private to the owner). Source of truth for product rules: `dashboard-react/PRODUCT.md`. Decision (2026-11-20): keep the name "Euphonia".

## Working rules (all tasks)

- English prompts. Delegated output is a draft: Claude reviews every diff, then runs the gates below.
- Delegate with `delegar` (local-assistant). Backends: `google` (Gemini, design CSS and components), `cloudflare` (mechanical rewrites, tests), `local` (small private edits). Spanish strings go through `traducir` (translategemma), then check the glossary: Pitch = Tono, take = toma, dark = oscuro, bright = brillante, Live = En vivo, "ooo"/"eee" in ASCII quotes. Never translate dark/bright as grave/agudo (that is low/high pitch).
- Use only theme tokens (`var(--card)`, `--ink`, `--ink-soft`, `--ink-heading`, `--ink-accent`, `--accent`, `--line-soft`, `--shadow`, `--shadow-rgb`). No raw hex in new CSS. Text on the page gradient uses `--ink`, never a lighter ink (contrast).
- Floors: tap targets at least 44px, body text at least 13px, visible focus (`outline: 2px solid var(--ink-accent)`), control borders at least 3:1, no emoji as icons, reduced motion respected, no new animations.
- Calm product: no streaks, scores or grades; "a compass, not a verdict" wording stays.

## Gates (Claude runs after each task)

```
cd dashboard-react
npx tsc --noEmit -p .
npx vitest run                 # 196+ tests green
npm run build
# optional visual check: npx vite preview --port 4173, then a Playwright/Edge screenshot at 1280 and 390 wide; no horizontal overflow
```

## Tasks

### T1: Takes screen (canvas artboard "Take analysis")
Model: Gemini drafts CSS; Claude edits `App.tsx` (Takes block) and `RecordingCard.tsx` markup.
Layout: left rail (Record button, takes list, current take highlighted with `aria-current`), main column: player card, "Your take against the reference" chart card, metric grid (8 cards: Pitch (avg), Loudness, Pitch variability, Clarity (HNR), Steadiness (jitter), Weight, Resonance F2, F3), "Staying in register" card, "Try this" card.
Acceptance: existing behaviour unchanged (record, delete with confirm, PhraseMatch, MetricModal opens from a metric card, GeneratedInsight); metric card is a real `<button>`; grid is `repeat(auto-fill, minmax(230px, 1fr))`; at 390px the rail stacks above the main column.
Prompt must include: current JSX of the Takes block and `RecordingCard`, the class names to style, the token list above.

### T2: Progress screen (artboard "Progress")
Model: Gemini drafts CSS; Claude edits `Progress.tsx`.
Layout: header with lessons chip (`3 of 12 lessons done` from `loadDone`), two trend cards (`LineChart`), star-diagram card, phrase-ending (`ContourChart`) card, saved-results list with per-row Delete and "Clear all history".
Acceptance: confirm-delete flow untouched; charts keep their aria-labels; legend uses line style as well as colour; results rows wrap on narrow screens.

### T3: Live cards (artboard "Live dashboard")
Model: Gemini drafts CSS; Claude edits `LiveScreen.tsx`.
Already done: two-column layout, cards, idle readout. Left: large pitch number card (Hz, note, cents), "Dark or bright" gradient bar with a folded "How do I change this?", microphone card (level bar, "Good distance", Calibrate again), and Speech/Singing plus Stop in the top bar (out of Options). Remove the toast that covers content (`loading Praat engine`): show it once inline in the Live header instead.
Acceptance: Start/Stop, Calibrate, simulation and view toggle still work; `aria-live` announcements unchanged.

### T4: Lessons two-pane (artboard "Lessons (redesign)")
Model: Gemini drafts CSS and the "Next up" card; Claude integrates `LessonsView.tsx`.
Layout: "Next up" hero (`nextLesson(done)`), list left, open lesson right (steps first, "Show the map" folds the embedded `LiveScreen`, accordions for Hear it / Use it / Practice timer). Below 860px the panel opens under the list.
Acceptance: deep-link `openId` still opens the right lesson; checkbox done state persists via `saveDone`; filter chips keep `aria-pressed`.

### T5: Calibration wizard single focus (artboards "Calibration ...")
Model: Gemini drafts CSS; Claude edits `CalibrationWizard.tsx`.
Layout: 3-segment step bar, one headline, phrase card, requirements list, collapsed examples; retry screen with an overlap diagram when `problem === "unsteady"`.
Acceptance: all `calibrationFlow` tests pass unchanged; Esc and Back/Skip work.

### T6: Tokens and hex cleanup (mechanical)
Model: Cloudflare for per-file rewrites (one file per call), Claude reviews.
Add type scale (`--text-xs` .. `--text-2xl`), spacing (`--space-1` .. `--space-8`), radius tokens to the theme root; replace the ~48 hardcoded hex colours in components with theme tokens; replace `font-size: Npx` in `index.css` with the type scale where the value matches. Acceptance: screenshots before and after match at 1280 and 390 in blossom and dusk-plum.

### T7: Split `index.css` (mechanical, last)
Model: Cloudflare, one chunk per call; Claude checks import order. Per-component CSS beside each component; keep cascade order (check `.picker`, `.lesson-*`, `.calwiz-*`). Acceptance: build output size within 2% and screenshots match.

### T8: Missing design states
Model: Claude in the Design canvas. Empty, error and permission-denied states; phone layouts; dark theme variants. Then T1 to T5 adopt them.

## Order
T1, T2, T3, T5, T4, then T6, T7 (so cleanup does not fight new CSS), with T8 alongside.

## Spanish
Every new `t("...")` string gets an `es.json` entry via `traducir`, checked against the glossary above.
