import json
import math

from tests.synth import make_tone
from vc_analysis import cli
from vc_analysis.pitch import F0Track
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
