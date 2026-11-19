"""Time the frozen sidecar's startup: uv run scripts/time_sidecar.py (after build_sidecar.py)."""
import json
import os
import shutil
import statistics
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from tests.synth import make_tone  # noqa: E402

EXE = ROOT / "dist-sidecar" / ("analyze.exe" if os.name == "nt" else "analyze")
RUNS = 5


def main() -> None:
    if not EXE.exists():
        sys.exit(f"sidecar not found: {EXE}\nbuild it first: uv run scripts/build_sidecar.py")
    tmp = Path(tempfile.gettempdir())
    before = {p.name for p in tmp.glob("_MEI*")}
    times = []
    with tempfile.TemporaryDirectory() as t:
        wav = Path(t) / "tone.wav"
        make_tone(str(wav), 220, secs=1.0)
        for _ in range(RUNS):
            t0 = time.perf_counter()
            p = subprocess.run([str(EXE), "range", str(wav)], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)
            times.append(time.perf_counter() - t0)
            if p.returncode != 0 or "low_hz" not in json.loads(p.stdout):
                sys.exit(f"sidecar run failed (exit {p.returncode}): {p.stdout}{p.stderr}")
    # Only folders that appeared during our runs (all finished) are our leftovers; older ones may belong to a running app.
    for p in tmp.glob("_MEI*"):
        if p.name not in before:
            shutil.rmtree(p, ignore_errors=True)
    print("times (s): " + ", ".join(f"{x:.2f}" for x in times))
    print(f"cold (run 1): {times[0]:.2f} s")
    print(f"warm (runs 2-5) median: {statistics.median(times[1:]):.2f} s")
    print(f"median of all {RUNS}: {statistics.median(times):.2f} s")


if __name__ == "__main__":
    main()
