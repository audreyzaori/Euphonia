# Owner review checklist: live map and guided lessons (2026-11-19)

Branch `feature/live-map-lessons`. About 40 minutes with your headset (Astro A50). Tick as you go; write what you saw next to anything that fails.

## 0. Start the app
- [ ] Desktop app (everything works): `cd dashboard-react && npm run build && cd ../electron && npm run build && npx electron .` (needs ffmpeg on PATH in dev). Or rebuild the installer with `npm run dist` in `electron/`.
- [ ] Browser only (Live and Lessons only; Takes, Singing and Progress show "desktop only"): `cd dashboard-react && npm run dev`.

## 1. Real-voice checks (highest risk, only you can do these)
The resonance dot was only tested on synthetic voices.
- [ ] **Silence:** Live, press Start, stay quiet. Good: no dot at all, "no voice detected".
- [ ] **Pitch only:** hold one vowel ("ahh") and glide from about 150 Hz up to 300 Hz without changing the vowel shape. Good: the dot moves up and barely moves sideways. Bad: it drifts sideways with pitch (the main thing this work was meant to prevent). Note how far it drifts.
- [ ] **Resonance only:** hold one pitch and change from a dark, deep "ahh" to a bright "ee". Good: the dot moves left to right. Note whether it reaches both ends.
- [ ] **Mic distance:** Options, "Set your mic distance", speak normally for 5 s. Then lean in and back. Good: the cue changes to "a bit close" and "a bit far", and "good distance" at your normal spot.
- [ ] **Own dark and bright:** Options, "Set your dark and bright". Try once with two almost identical sounds; good: it says they were too similar and keeps the old values. Then do it properly; the "Not calibrated yet" note should disappear.
- [ ] **Low voice (octave errors):** speak at your normal low pitch. Good: the pitch reading is right and the dot stays steady. Bad: pitch jumps by an octave or the dot jumps around.
- [ ] **Over time view:** toggle "Over time", speak with ups and downs. Good: a clear line for about 10 s, gaps when you stop.
- [ ] **Pitch cap:** Lessons, Pitch. Go above about 350 Hz. Good: "Ease off, that's above the comfortable range." and the dot dims.
- [ ] **Whisper siren:** Lessons, Vocal tract length. Whisper "uhh" sliding to "ehh" at desk distance. Good: the dot slides left to right on a midline. Bad: it stays hidden (whisper too quiet for the gate) or jumps.

## 2. Does it feel friendlier? (my three success checks)
- [ ] From opening the app, can you start listening within one click?
- [ ] Can you find a lesson and understand what to do without help?
- [ ] Can you explain what the map's left-right and up-down mean without help?
- [ ] On a narrow window (about phone width): tabs fit, nothing clipped, no sideways scroll.
- [ ] Do the new screens match your theme in at least one light and one dark theme?

## 3. Desktop-only behaviour (I could not see these)
- [ ] Takes tab: record a take; while recording, the other tabs are disabled with "Stop recording to switch tabs." After stopping, switching works.
- [ ] Reference targets, Singing practice and Progress still work in their new tabs (Takes and Progress).
- [ ] Reference band in Live Options still draws a goal band from a saved target.
- [ ] Lesson links open in your system browser, not inside the app.
- [ ] Leaving Live or closing a lesson card turns the mic indicator off.

## 4. Content to proofread
- [ ] Read all 12 lessons in `dashboard-react/src/lessons/lessons.ts` against L's guide (rentry.co/Lsguide). I wrote them from facts about the guide, and no reviewer saw the guide itself. Check the safety lines on lessons 2, 3, 4 and 6.
- [ ] Are the Selene Archive links (home and guide page only) enough, or do you want links to specific clips?

## 5. Decisions I need from you
- [ ] **Tone:** keep the upstream playful copy and emoji ("finding the sound that feels like you 💗✨", "gentle cheat sheet", ⏳ and ✨ in badges), or switch to plain wording like the new screens?
- [ ] **Rest prompt:** 10 minutes is my guess (the guide suggests about 30 minutes of daily warm-up). Keep or change?
- [ ] **Scope for next:** add a twang drill (lesson 8) and a weight gauge, or wait until the real-voice checks above show the resonance reading is trustworthy?
- [ ] **Shipping:** open a PR into `feature/voice-coach` now, or hold until sections 1 and 3 pass?

## Known limits (not bugs)
Listed in `docs/notes/known-issues.md`: resonance is approximate and live formant tracking is not used; default dark and bright values are synthetic; whisper position cannot be calibrated; only lessons 2, 3, 4 and 6 have drills.
