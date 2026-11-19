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
