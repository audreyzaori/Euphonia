import json
import math

from tests.synth import make_tone
from vc_analysis import cli
from vc_analysis.pitch import F0Track, extract_f0
from vc_analysis.singing import Note, score_notes, vocal_range


def track(hz, secs=1.0, step=0.01):
    n = int(secs / step)
    return F0Track(times=[i * step for i in range(n)], hz=[hz] * n)


def test_in_tune_hits():
    (r,) = score_notes(track(440.0), [Note(0, 1, 69)])
    assert abs(r.median_cents_error) < 1 and r.hit


def test_80_cents_sharp_misses():
    (r,) = score_notes(track(440 * 2 ** (80 / 1200)), [Note(0, 1, 69)])
    assert abs(r.median_cents_error - 80) < 1 and not r.hit


def test_unvoiced_window():
    (r,) = score_notes(track(None), [Note(0, 1, 69)])
    assert r.median_cents_error is None and r.hit is False


def test_vocal_range_percentiles():
    hz = [200 + 680 * i / 99 for i in range(100)]
    lo, hi = vocal_range(F0Track(times=[i * 0.01 for i in range(100)], hz=hz))
    assert abs(lo - 234) / 234 < 0.05 and abs(hi - 846) / 846 < 0.05


def test_cli_sing_and_range(tmp_path, capsys):
    wav = str(tmp_path / "t.wav")
    make_tone(wav, 440.0, secs=1.0)
    mel = tmp_path / "m.json"
    mel.write_text(json.dumps([{"start_s": 0.2, "dur_s": 0.6, "midi": 69}]))
    assert cli.main(["sing", wav, "--melody", str(mel)]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["notes"][0]["hit"] is True and abs(out["notes"][0]["median_cents_error"]) < 20
    assert math.isclose(out["range"]["low_midi"], 69, abs_tol=0.5)
    assert cli.main(["range", wav]) == 0
    assert json.loads(capsys.readouterr().out)["high_midi"] > 68


def test_cli_range_silence_is_error_json(tmp_path, capsys):
    wav = str(tmp_path / "s.wav")
    make_tone(wav, 0, secs=1.0)
    assert cli.main(["range", wav]) == 1
    assert "error" in json.loads(capsys.readouterr().out)


def _melody_wav(path, lead_s, hzs):
    import wave
    import numpy as np
    sr = 16000
    t = np.arange(sr) / sr
    parts = [np.zeros(int(lead_s * sr))]
    for hz in hzs:
        parts.append(sum(np.sin(2 * np.pi * hz * k * t) / k for k in range(1, 4)) * 0.4)
    x = np.concatenate(parts)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def test_late_start_is_aligned(tmp_path):
    from vc_analysis.singing import align_notes, midi_to_hz
    wav = str(tmp_path / "late.wav")
    midis = [60, 64, 67]
    _melody_wav(wav, 0.6, [midi_to_hz(m) for m in midis])
    tr = extract_f0(wav)
    notes = [Note(i, 1.0, m) for i, m in enumerate(midis)]
    assert not all(r.hit for r in score_notes(tr, notes))  # unaligned: wrong
    results = score_notes(tr, align_notes(tr, notes))
    assert all(r.hit for r in results), [r.median_cents_error for r in results]


def test_align_notes_pure():
    from vc_analysis.singing import align_notes
    tr = F0Track(times=[0.0, 0.1, 0.2, 0.3], hz=[None, None, 200.0, 200.0])
    (n,) = align_notes(tr, [Note(1.0, 1, 60)])
    assert abs(n.start_s - 0.2) < 1e-9
    assert align_notes(track(None), [Note(1, 1, 60)])[0].start_s == 1


def test_high_sung_note_not_halved(tmp_path, capsys):
    wav = str(tmp_path / "hi.wav")
    make_tone(wav, 880.0)
    assert cli.main(["range", wav]) == 0
    assert abs(json.loads(capsys.readouterr().out)["high_hz"] - 880) < 10


def test_wav_for_cleans_temp(tmp_path, monkeypatch):
    import analyze
    from pathlib import Path
    from vc_analysis.pitch import wav_for
    made = tmp_path / "conv"

    def fake(src):
        made.mkdir()
        (made / "analysis.wav").write_bytes(b"x")
        return made / "analysis.wav"

    monkeypatch.setattr(analyze, "to_wav_mono", fake)
    with wav_for(tmp_path / "a.webm") as w:
        assert w.exists()
    assert not made.exists()
    with wav_for(tmp_path / "b.wav") as w:
        assert w == Path(tmp_path / "b.wav")
