# Voice Coach v2 — Design addendum

Date: 2026-11-18. Status: requested by the owner ("add them too!"); the owner skipped the questions, so every choice below is the builder's call, marked **[call]**. Extends `2026-11-18-voice-coach-design.md`.

## Intent
Close the three gaps found in the final review of v1: (1) singing and phrase-match results were never saved, so progress could not be tracked (the original spec asked for saved sessions with dates and a personal baseline); (2) singing was scored against absolute pitch, so singing the right melody in another key marked every note wrong; (3) reference targets could not be deleted from the screen.

## Goals
- **Saved results with dates:** every scored singing take and every phrase-match take is saved automatically as a small record (numbers only, no audio, no file paths), listed in a Progress section with simple trends, deletable one by one or all at once.
- **Pitch-adjusted singing:** a mode "In my own key" scores the melody's intervals: it estimates how far (in cents, folded to the nearest octave) the singer is from the written pitch, removes it, and scores what is left; it reports the transposition in plain words ("about 3 semitones lower than written"). The existing "Exact pitch" mode stays.
- **Delete reference targets:** a delete action per target removes its saved JSON and its copied clip from the user-data folder, after an in-page confirmation.

## Non-goals
- Saving audio of any take. Cloud sync or export. Editing saved results. Comparing against other people.
- Charts beyond a simple trend line per kind. Per-note history.
- Changing how speech takes (Euphonia's recordings) are stored.

## Anti-goals
- A progress screen that grades the user ("you got worse"): trends are framed as a compass against the user's own history, in Euphonia's gentle tone.
- Saving anything the renderer could forge or that identifies files on disk.

## Constraints (all v1 constraints still apply)
- Windows desktop, offline, GPL-3.0-or-later project. The renderer never supplies a filesystem path or flag beyond the main-process allow-list; ids are validated against main's own listings.
- Zone colors: blue only for the masculine register, never for generic "needs work".
- Browser/Pyodide build is out of scope: the new screens show "desktop app only".

## Decided design
- **Where results live [call]:** one small JSON file per session in a `voice-coach-sessions/` folder under the app's user-data directory, written by the main process only. The main process assigns `id` (UUID) and `date` (ISO timestamp); the renderer sends only the result numbers, which main validates (kind in {sing, match}, bounded label ≤ 80 chars, numbers finite or null, unknown keys dropped).
- **Auto-save [call]:** saving happens automatically after a scored take, with a visible "Saved to your progress" note and a delete option; no extra button to forget.
- **Default mode [call]:** singing defaults to "In my own key" (the transposition is always displayed so it is never hidden), because the motivating complaint was being marked wrong for a correct melody in a different key. The mode is remembered (`localStorage` key `vc:singMode`, try/catch).
- **Transposition estimate [call]:** the median of the per-note signed cents errors of voiced notes, each folded into [-600, 600) cents (so singing an octave lower is the same as in tune); needs at least 2 voiced notes, otherwise the take is scored in exact mode and the result says so. Hit tolerance stays 50 cents.
- **Trends [call]:** singing: hit rate (hits / voiced notes) per take; phrase match: shape error in semitones per take; each with the date on the x axis, drawn with the existing `LineChart` component. Headline text compares the latest value with the median of previous ones in plain words.
- **Delete target [call]:** main resolves the clip from the target JSON's `source_path` file name inside the targets folder (never from the renderer), deletes both files, and the list refreshes; sessions that mention the target keep their stored label.

## Approaches considered
1. **Per-session JSON files in user-data, written by main (chosen).** Matches the existing reference-target storage and the tolerant listing (`readJsonDir`); one bad file never hides the rest.
2. A single `sessions.json`: simpler to read, but one corrupt write loses all history and needs atomic-rename code.
3. IndexedDB in the renderer (as Euphonia's browser mode does): works in both builds but the desktop app keeps its data on disk files on purpose, and the renderer would become the source of truth for dates.

## Left to the builder
File and function names beyond the interfaces in the plan; the exact copy and layout of the Progress section within the existing theme/tokens; how to share note-name and zone helpers.
