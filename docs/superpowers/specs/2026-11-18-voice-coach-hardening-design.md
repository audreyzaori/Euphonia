# Voice Coach — Hardening design

Date: 2026-11-18. Source: the owner's repo audit report (10 findings) and their request "address all your concerns". Extends the v1 and v2 designs. The owner gave no further answers, so every choice is the builder's call, marked **[call]**.

## Intent
Make the app safe to open source and robust in ordinary use: no hung analyzer, no cryptic errors from odd labels or damaged files, singing scoring that survives a noisy room, no half-written data files, a packaging guard against a broken ffmpeg, tests for the code that deletes files, and a privacy-clean history before the repo goes public.

## Goals (one per audit finding)
1. **Privacy before public:** no personal email in published history; no local-machine paths in tracked files.
2. **No hung sidecar:** every analyzer and ffmpeg run has a time limit; on timeout the process tree is killed and the user gets a readable error; quitting the app kills running children.
3. **Reference labels checked in the main process:** 1..80 characters after trim, passed to Python so that a leading `-` is harmless.
4. **Noise-robust singing:** frames far quieter than the take's loudest sound are treated as unvoiced, so a hum or a click cannot move the melody onset or the vocal range.
5. **Packaging guard:** fail the package step if `ffmpeg.exe` is a Git LFS pointer or a stub.
6. **Tests for the file-deleting handlers** by moving their logic into a module with no Electron import.
7. **Startup cost measured**, and the sidecar switched to a folder build only if the measurement says it is slow.
8. **Damaged reference targets** give one readable error.
9. **Atomic writes** for target and session JSON files.
10. **`match` lists ids from file names**, not by parsing every target.

## Non-goals
Changing scoring rules beyond the noise gate; moving to a database; re-architecting IPC; installer signing; the known-issues items not listed above.

## Anti-goals
A gate so aggressive that quiet sung notes disappear; a timeout so short that a long speech recording is killed; deleting history without the owner's explicit confirmation.

## Constraints
All v1/v2 constraints stand: the renderer never supplies a path or flag outside the allow-list; main assigns session id/date; pitch ceiling 1100 for takes; hit tolerance 50 cents; no hard-coded colors; GPL-3.0-or-later; Windows desktop, offline.

## Decided design
- **Timeouts [call]:** 120 s for `vc:run` commands, 90 s for each ffmpeg conversion (so ffmpeg's own readable message fires before the outer limit), 300 s for the legacy speech-recording analysis (long takes). Windows kills the whole tree with `taskkill /PID <pid> /T /F` because the frozen exe spawns a child.
- **Label passing [call]:** the main process builds `--label=<text>` (one argument) for the sidecar, which argparse accepts even when the text starts with `-`; labels are still limited to 1..80 characters after trim, and the Python slug used in file names is cut to 40 characters.
- **Noise gate [call]:** `extract_f0` gets an optional `min_db_below_peak` argument; for singing and range takes it is 20 dB (a voiced frame whose intensity is more than 20 dB under the reference level becomes unvoiced; reference level = 90th percentile of voiced-frame intensities, so one short loud burst cannot gate out the take; match takes and reference clips are not gated, speech phrases keep quiet endings). Praat already unvoices anything below about -30 dB, so 25 dB protected only a ~4 dB band. Default `None` keeps every other caller unchanged. Onset alignment also needs a run of at least 5 consecutive voiced frames.
- **Atomic write [call]:** write `<name>.tmp`, then rename over the final name; listings ignore `.tmp` files.
- **History rewrite [call]:** done on a fresh clone in a scratch folder with `git filter-repo` (or `git filter-branch` if that is what is installed), mapping the personal author email to the GitHub no-reply address; the result is verified there; the force-push to the private repo happens only after the owner confirms. A backup branch is kept.
- **Startup rule [call]:** if the median cold run of `analyze.exe range <1 s wav>` is under 2.0 s, keep the one-file build and record the number; otherwise switch to a folder build.

## Left to the builder
File names beyond those in the plan; the exact wording of error messages (they must be readable and say what to do).
