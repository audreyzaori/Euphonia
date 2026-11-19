import statistics

from synth import make_tone, make_vowel
from vc_analysis.pitch import extract_f0


def _voiced(path):
    return [h for h in extract_f0(str(path)).hz if h]


def test_tone_220(tmp_path):
    p = tmp_path / "t.wav"
    make_tone(str(p), 220)
    assert abs(statistics.median(_voiced(p)) - 220) < 3


def test_soprano_880_not_halved(tmp_path):  # octave error guard
    p = tmp_path / "t.wav"
    make_tone(str(p), 880)
    assert abs(statistics.median(_voiced(p)) - 880) < 10


def test_silence_all_unvoiced(tmp_path):
    p = tmp_path / "s.wav"
    make_tone(str(p), 0)
    assert all(h is None for h in extract_f0(str(p)).hz)


def test_make_vowel_pitches_at_f0(tmp_path):
    p = tmp_path / "v.wav"
    make_vowel(str(p), 150, (700, 1200, 2500))
    assert abs(statistics.median(_voiced(p)) - 150) < 3


def test_missing_ffmpeg_is_readable_and_leaves_no_temp_folder(tmp_path, monkeypatch):
    import subprocess
    import tempfile
    import pytest
    from vc_analysis.cli import main
    from vc_analysis.pitch import FfmpegMissing, wav_for

    made = []
    real_mkdtemp = tempfile.mkdtemp
    monkeypatch.setattr(tempfile, "mkdtemp", lambda *a, **k: made.append(real_mkdtemp(*a, **k)) or made[-1])

    def no_ffmpeg(*a, **k):
        raise FileNotFoundError(2, "The system cannot find the file specified")

    monkeypatch.setattr(subprocess, "run", no_ffmpeg)
    src = tmp_path / "take.webm"
    src.write_bytes(b"x")
    with pytest.raises(FfmpegMissing, match="ffmpeg not found"):
        with wav_for(src):
            pass
    assert made and not any(__import__("os").path.exists(d) for d in made)

    import json
    out = []
    monkeypatch.setattr("builtins.print", lambda s: out.append(s))
    assert main(["range", str(src)]) == 1
    assert "ffmpeg not found" in json.loads(out[0])["error"]


def test_ffmpeg_timeout_is_readable_and_cleans_up(tmp_path, monkeypatch):
    import subprocess
    import tempfile

    import analyze
    import pytest

    made = []
    real_mkdtemp = tempfile.mkdtemp
    monkeypatch.setattr(tempfile, "mkdtemp", lambda *a, **k: made.append(real_mkdtemp(*a, **k)) or made[-1])

    def boom(*a, **k):
        raise subprocess.TimeoutExpired(cmd="ffmpeg", timeout=k.get("timeout"))

    monkeypatch.setattr(analyze.subprocess, "run", boom)
    src = tmp_path / "x.webm"
    src.write_bytes(b"junk")
    with pytest.raises(TimeoutError, match="ffmpeg took too long"):
        analyze.to_wav_mono(src)
    assert made and not __import__("os").path.exists(made[0])


def test_noise_gate_drops_quiet_hum(tmp_path):
    from synth import make_hum_then_tone
    p = str(tmp_path / "h.wav")
    make_hum_then_tone(p)
    gated = extract_f0(p, min_db_below_peak=20.0)
    first = [h for t, h in zip(gated.times, gated.hz) if t < 0.9]
    second = [h for t, h in zip(gated.times, gated.hz) if t >= 1.1 and h]
    assert first and all(h is None for h in first)
    assert abs(statistics.median(second) - 220) < 3
    ungated = extract_f0(p)
    assert any(h for t, h in zip(ungated.times, ungated.hz) if t < 0.9)  # default unchanged


def test_noise_gate_silent_and_hum_only(tmp_path):
    from synth import make_hum_then_tone
    s, h = str(tmp_path / "s.wav"), str(tmp_path / "h.wav")
    make_tone(s, 0)
    make_hum_then_tone(h, tone_amp=0.01)
    for p in (s, h):
        assert len(extract_f0(p, min_db_below_peak=20.0).times) > 0
    from vc_analysis import cli
    assert cli.main(["range", s]) == 1


def test_noise_gate_short_loud_burst_does_not_gate_out_the_take(tmp_path):
    import wave

    import numpy as np

    from vc_analysis.singing import vocal_range
    sr = 16000
    t = np.arange(2 * sr) / sr
    x = 0.04 * np.sin(2 * np.pi * 220 * t)
    b = slice(int(1.0 * sr), int(1.06 * sr))  # 60 ms voiced burst, ~27 dB louder
    x[b] = 0.9 * np.sin(2 * np.pi * 440 * t[b])
    p = str(tmp_path / "burst.wav")
    with wave.open(p, "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(sr)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    raw, gated = extract_f0(p, ceiling=1100.0), extract_f0(p, ceiling=1100.0, min_db_below_peak=20.0)
    quiet = [i for i, (tm, h) in enumerate(zip(raw.times, raw.hz)) if h and not 0.95 < tm < 1.11]
    kept = sum(gated.hz[i] is not None for i in quiet)
    assert kept >= 0.9 * len(quiet), (kept, len(quiet))
    assert vocal_range(gated)[1] < 300  # high end stays near 220, not the 440 burst
