# Sidecar startup time (--onefile)

Date: 2026-11-18. Python 3.13.14, PyInstaller 6.21.0. Measured on the development machine, not the owner's PC.

Method: `uv run scripts/build_sidecar.py`, then `uv run scripts/time_sidecar.py`. It writes a 1 s 220 Hz tone,
runs `dist-sidecar/analyze.exe range <wav>` five times in fresh processes (wall time via `time.perf_counter`,
each must exit 0 and print JSON with `low_hz`), and removes only the `_MEI*` temp folders created during those runs.

| Run | Wall time (s) |
|-----|---------------|
| 1 (cold) | 1.62 |
| 2 | 1.65 |
| 3 | 1.57 |
| 4 | 1.60 |
| 5 | 1.62 |

Cold run: 1.62 s. Warm runs (2-5) median: 1.61 s. Median of all five: 1.62 s.

Caveat: antivirus and disk speed on the owner's PC can change these numbers; re-run the script there to confirm.
The installed app's `%TEMP%` behavior was not measured.

Decision: kept --onefile (median 1.62 s < 2.0 s)
