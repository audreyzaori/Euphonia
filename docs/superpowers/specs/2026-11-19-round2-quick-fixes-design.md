# Round 2, step 1: quick fixes (short design)

Approved by the owner 2026-11-19 ("looks okay go ahead") as the first of five steps: 1 quick fixes, 2 live map + calibration, 3 guided lessons, 4 star diagram, 5 note-by-note singing.

## Why
Owner screenshots show text buttons spilling out of small circles, unstyled white form controls in dark themes, the live dot stuck half off the map, and asked for a `.env` Gemini key and more reading passages.

## Changes
1. **Text buttons.** `settings-btn` is the 34 px round icon button (theme toggle, settings). Text buttons reuse it in `ReferenceImport.tsx`, `pages/Singing.tsx`, `PhraseMatch.tsx` and `Progress.tsx`, so labels overflow. Add one pill text-button class (theme variables only, same look as the existing live/lesson buttons, disabled and focus-visible states) and use it for every text button there. `App.tsx:185` (the gear icon) stays `settings-btn`.
2. **Form controls.** Theme `select`, text `input` and `textarea` app-wide with CSS variables (background, text, border, radius, focus ring) so they are readable in dark and light themes.
3. **Dot stays on the map.** In `LiveMap.tsx` the dot is kept fully inside the canvas (inset by its radius). When x is clamped at either end, draw a small edge marker and show one caption under the map: "Your voice is past the edge of the map. Calibrate in Options to fit it." (Step 2 replaces calibration; this is the stop-gap.)
4. **Gemini key from `.env`.** Add `.env` (and `.env.*` except `.env.example`) to `.gitignore` first. Add `.env.example` with `GEMINI_API_KEY=`. In `electron/src/settings.ts`, `getApiKey()` returns the saved encrypted key if present, otherwise `process.env.GEMINI_API_KEY`, otherwise a value read from a `.env` file in the repo root in dev (or next to the app in the packaged build) with a tiny parser (no new dependency; `KEY=value`, `#` comments, optional quotes). Never log the key. The settings screen says when the key comes from `.env`.
5. **More passages.** `phrases.ts` has 6 entries. Add: "The North Wind and the Sun" (public-domain Aesop text used in phonetics), and our own short practice sets: bright "ee" vowels, no-nasal sentences (check nasality), questions (rising intonation), counting 1 to 20, days and months, everyday phrases (ordering, greetings, phone openers), and a short paragraph for longer reading. Own wording only; nothing copied from L's guide. Keep the existing ids.

## Not in this step
Grid redesign and zones, calibration wizard, guided lessons, star diagram, singing changes, overall visual direction.

## Checks
`npm test` and `npm run build` in `dashboard-react`, `npm run build` in `electron`; Playwright screenshots of Takes (Reference targets, Singing, Progress) and Live in one light and one dark theme at 1280 px; unit tests for the `.env` parser (pure function) and the dot clamp helper.
