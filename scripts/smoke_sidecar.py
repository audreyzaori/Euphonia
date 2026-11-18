"""Smoke test the frozen sidecar: uv run scripts/smoke_sidecar.py (after build_sidecar.py)."""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from tests.synth import make_tone, make_vowel  # noqa: E402

EXE = ROOT / "dist-sidecar" / ("analyze.exe" if os.name == "nt" else "analyze")
ENV = {k: v for k, v in os.environ.items() if k != "PYTHONIOENCODING"}


def run(*args, ok=True):
    p = subprocess.run([str(EXE), *map(str, args)], capture_output=True, text=True, encoding="utf-8", errors="replace", env=ENV, timeout=300)
    if ok:
        assert p.returncode == 0, (args, p.returncode, p.stdout, p.stderr)
        return json.loads(p.stdout)  # exactly one JSON object, or this raises
    assert p.returncode != 0, (args, p.stdout)
    assert "error" in json.loads(p.stdout), p.stdout
    return None


def main() -> None:
    assert EXE.exists(), f"build the sidecar first: {EXE}"
    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        vowel, tone, store = t / "vowel.wav", t / "tone.wav", t / "store"
        make_vowel(str(vowel), 200, [700, 1200, 2600], secs=2.0)
        make_tone(str(tone), 220, secs=8.0)
        store.mkdir()

        ref = run("reference", vowel, "--label", "x", "--store-dir", store)
        target = store / f"{ref['id']}.json"
        assert target.exists()

        m = run("match", vowel, "--reference", target)
        assert "offset_semitones" in m and m["contour_st"], m

        s = run("sing", tone, "--melody", ROOT / "melodies" / "scale.json")
        assert s["notes"] and "range" in s, s

        r = run("range", tone)
        assert r["low_hz"] and r["high_hz"], r

        run("reference", t / "missing.wav", "--label", "x", "--store-dir", store, ok=False)
        run("range", t / "missing.wav", ok=False)

        out = t / "out"
        p = subprocess.run([str(EXE), str(vowel), "--label", "x", "--output-root", str(out)],
                           capture_output=True, text=True, encoding="utf-8", errors="replace", env=ENV, timeout=300)
        assert p.returncode == 0 and (out / "recordings.json").exists(), (p.stdout, p.stderr)
    print("smoke_sidecar: all checks passed")


if __name__ == "__main__":
    main()
