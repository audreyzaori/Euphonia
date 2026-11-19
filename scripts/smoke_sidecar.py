"""Smoke test the frozen sidecar: uv run scripts/smoke_sidecar.py (after build_sidecar.py)."""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from tests.synth import make_hum_then_tone, make_tone, make_vowel  # noqa: E402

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


def _concat(t, name, hzs):
    """One 1 s harmonic tone per frequency, back to back (0 = silence)."""
    import wave
    frames = b""
    for i, hz in enumerate(hzs):
        make_tone(str(t / f"_p{i}.wav"), hz, secs=1.0)
        with wave.open(str(t / f"_p{i}.wav")) as w:
            frames += w.readframes(w.getnframes())
    with wave.open(str(t / name), "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(16000)
        w.writeframes(frames)
    return t / name


def main() -> None:
    assert EXE.exists(), f"build the sidecar first: {EXE}"
    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        vowel, tone, store = t / "vowel.wav", t / "tone.wav", t / "store"
        make_vowel(str(vowel), 200, [700, 1200, 2600], secs=2.0)
        make_tone(str(tone), 220, secs=8.0)
        store.mkdir()

        ref = run("reference", vowel, "--label=x", "--store-dir", store)
        target = store / f"{ref['id']}.json"
        assert target.exists()

        m = run("match", vowel, "--reference", target)
        assert "offset_semitones" in m and m["contour_st"], m

        scale = ROOT / "melodies" / "scale.json"
        sung = _concat(t, "sung.wav", [261.63, 293.66, 329.63])
        s = run("sing", sung, "--melody", scale)
        n = s["notes"]
        for x in n[:3]:
            assert x["hit"] and abs(x["median_cents_error"]) <= 50, x
        for x in n[3:]:
            assert not x["hit"] and x["median_cents_error"] is None, x
        flat = _concat(t, "flat.wav", [261.63 * 2 ** (-80 / 1200)])
        f = run("sing", flat, "--melody", scale)["notes"][0]
        assert not f["hit"] and abs(abs(f["median_cents_error"]) - 80) <= 15, f

        sharp = _concat(t, "sharp.wav", [261.63 * 2 ** (300 / 1200), 293.66 * 2 ** (300 / 1200), 329.63 * 2 ** (300 / 1200)])
        e = run("sing", sharp, "--melody", scale)
        assert e["mode"] == "exact" and not all(x["hit"] for x in e["notes"][:3]), e
        rel = run("sing", sharp, "--melody", scale, "--relative")
        assert rel["mode"] == "relative" and abs(rel["transposition_cents"] - 300) <= 5, rel
        assert all(x["hit"] for x in rel["notes"][:3]) and rel["summary"]["hits"] == rel["summary"]["voiced"] == 3, rel

        r = run("range", _concat(t, "two.wav", [220, 880]))
        assert abs(r["low_hz"] / 220 - 1) < 0.1 and abs(r["high_hz"] / 880 - 1) < 0.1, r

        hum = t / "hum.wav"  # 1 s of 22 dB-quieter 100 Hz hum, then 1 s of 220 Hz (midi 57)
        make_hum_then_tone(str(hum), hum_amp=0.5 * 10 ** (-22 / 20))
        mel = t / "a3.json"
        mel.write_text(json.dumps([{"start_s": 0, "dur_s": 1, "midi": 57}]))
        hs = run("sing", hum, "--melody", mel)
        assert hs["notes"][0]["hit"] and abs(hs["notes"][0]["start_s"] - 1.0) < 0.1, hs
        hr = run("range", hum)
        assert abs(hr["high_hz"] / 220 - 1) < 0.1 and abs(hr["low_hz"] / 220 - 1) < 0.1, hr  # no 100 Hz low end

        run("sing", sung, "--melody", t / "nope.json", ok=False)
        run("reference", _concat(t, "silent.wav", [0]), "--label", "x", "--store-dir", store, ok=False)
        run("reference", t / "missing.wav", "--label", "x", "--store-dir", store, ok=False)
        run("range", t / "missing.wav", ok=False)

        out = t / "out"
        p = subprocess.run([str(EXE), str(vowel), "--label", "x", "--output-root", str(out)],
                           capture_output=True, text=True, encoding="utf-8", errors="replace", env=ENV, timeout=300)
        assert p.returncode == 0 and (out / "recordings.json").exists(), (p.stdout, p.stderr)
    print("smoke_sidecar: all checks passed")


if __name__ == "__main__":
    main()
