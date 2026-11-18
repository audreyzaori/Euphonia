# Voice Coach — Design

Date: 2026-11-18. Status: approved by owner 2026-11-18.

## Intent and why
A desktop tool for one user (the owner), possibly open-sourced later, to practice **voice feminization** and **singing**. Today the owner judges feminization only by ear and by felt resonance, with crude manual tools. The tool gives professional-grade, objective measurement (the kind a voice lab uses) so felt resonance can be tied to numbers, and progress can be tracked over time.

## Goals
- Measure speech: pitch (mean, range, contour), formants F1–F3 on vowels and phrases, brightness, voice quality (jitter, shimmer, HNR), vocal weight.
- Measure singing: pitch accuracy against a target melody; vocal range profile.
- **Live mode:** a screen at the desk showing pitch and resonance while speaking/singing.
- **Reference targets:** analyze a local audio clip (e.g. a YouTube download the user supplies) and use its pitch range, contour and formants as the user's target; phrases/samples to match.
- Saved sessions with dates; compare against the user's own baseline.
- Runs on Windows with the owner's Astro A50 headset mic, offline, data stays local.

## Non-goals
- Phone/mobile app and in-car audio-only coaching (possible later; not v1).
- Calibrated loudness (dB SPL): a headset mic can't support it.
- Voice conversion / synthesis, and a full mimicking feature (v1 only has phrase matching against references).
- Clinical claims. Numbers are a compass, framed against the user's own baseline, not a verdict.
- Bundling or downloading copyrighted audio in the repo.

## Anti-goals
- A pitch tuner with a nice skin that isn't credible as measurement.
- Absolute "sounds female" scores; resonance is noisy across vowel, mic and room.
- Making the user depend on cloud services or an API key.

## Constraints
- Windows 11 desktop, Astro A50 boom mic (consistent placement matters more than mic model).
- Praat is the analysis standard. Praat and Parselmouth are GPL, so a distributed build is likely effectively GPL. **Open licensing must be decided before open-sourcing.**
- Driving noise rules out trusting resonance measurements taken in the car.

## Approaches considered
1. **Fork Euphonia (MIT, active, Windows desktop, Praat-based)** and add modules. Least work, polished dashboard, session history, reference voices. Cost: Electron + React + Python stack is heavy; upstream is described as largely AI-written and its code is unreviewed. **Chosen by the owner.**
2. Python desktop app from scratch (Praat via parselmouth + a charting library). Lighter stack and full control; rebuilds what Euphonia already has.
3. Browser-only app with JavaScript analysis. Easy to share, but formant tracking is weaker than Praat, which works against "professional."

Other open-source projects found (Braat, Vox, trans-voice-trainer, audirs, Nightingale, Vocalous) were rejected as bases: archived, unlicensed, GPL-only, or narrower. Nightingale and Vocalous are useful references for singing scoring.

## Design (decided)
- Base: fork of Yuuzulight/Euphonia (itself a fork of scratchyone/voice-training-ui). Keep its record → analyze → dashboard flow and history.
- Add four modules on top:
  1. **Live view:** streaming pitch and resonance from the mic during speech/singing.
  2. **Singing:** note accuracy against a target melody; vocal range profile.
  3. **Reference targets:** import a local clip, analyze it, store as a target the dashboard compares against.
  4. **Phrase/exercise guide with teleprompter (owner request):** pick a phrase or passage (e.g. Rainbow Passage), see it as large scrolling teleprompter text while recording, hear the reference, say it, compare contour and resonance. Scroll speed adjustable.
- Reference audio stays on the user's machine; the repo ships no downloaded clips.
- Mimicking beyond phrase matching: later.

## Builder's calls (not agreed with the owner; owner should check)
- Keep Euphonia's Gemini insights (owner confirmed); optional, so the app still works without an API key.
- Live mode may use a lighter streaming analysis than the post-take Praat pass, with the post-take pass as the reliable number.
- Starter targets from published voice research are an optional extra, only if the sources can be cited.
- Project name: working title "Voice Coach".

## Left to the builder
- Review Euphonia's code and `ARCHITECTURE.md` first, then decide how to structure new modules, and confirm the fork is worth keeping (fallback: approach 2).
- Confirm audio capture works with the A50 on Windows, and how live streaming reaches the analysis engine.
- Choose the singing-scoring method and the melody/target file format.
- Licensing path for the fork.
- Test strategy for analysis code (fixtures of recorded audio with known pitch/formants).
