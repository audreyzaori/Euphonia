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
    tr = F0Track(times=[i * 0.1 for i in range(9)], hz=[None, None] + [200.0] * 7)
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


def _melody_track(midis, shift_cents=0.0, bad=None):
    from vc_analysis.singing import midi_to_hz
    hz = []
    for i, m in enumerate(midis):
        c = shift_cents + (bad[1] if bad and bad[0] == i else 0)
        hz += [midi_to_hz(m) * 2 ** (c / 1200)] * 100
    return F0Track(times=[i * 0.01 for i in range(len(hz))], hz=hz)


MEL = [Note(i, 1.0, m) for i, m in enumerate([60, 64, 67])]


def test_fold_cents():
    from vc_analysis.singing import fold_cents
    assert [fold_cents(c) for c in (0, 700, -700, 1200, 600)] == [0, -500, 500, 0, -600]


def test_relative_sharp_take():
    from vc_analysis.singing import score_notes_relative
    tr = _melody_track([60, 64, 67], 300)
    assert not any(r.hit for r in score_notes(tr, MEL))
    res, t = score_notes_relative(tr, MEL)
    assert all(r.hit for r in res) and abs(t - 300) < 5


def test_relative_octave_lower():
    from vc_analysis.singing import score_notes_relative
    res, t = score_notes_relative(_melody_track([60, 64, 67], -1200), MEL)
    assert all(r.hit for r in res) and abs(t) < 5


def test_relative_degenerate():
    from vc_analysis.singing import score_notes_relative
    one = _melody_track([60, 64, 67], 300)
    one.hz[100:] = [None] * 200
    res, t = score_notes_relative(one, MEL)
    assert t is None and [r.median_cents_error for r in res] == [r.median_cents_error for r in score_notes(one, MEL)]
    res, t = score_notes_relative(track(None, 3.0), MEL)
    assert t is None and not any(r.hit for r in res)
    assert score_notes_relative(track(440.0), []) == ([], None)


def test_relative_wrong_middle_note_misses():
    from vc_analysis.singing import score_notes_relative
    res, t = score_notes_relative(_melody_track([60, 64, 67], 0, bad=(1, 200)), MEL)
    assert [r.hit for r in res] == [True, False, True]


def test_cli_relative(tmp_path, capsys):
    from vc_analysis.singing import midi_to_hz
    wav = str(tmp_path / "r.wav")
    _melody_wav(wav, 0.2, [midi_to_hz(64), midi_to_hz(68)])
    mel = tmp_path / "m.json"
    mel.write_text(json.dumps([{"start_s": 0, "dur_s": 1, "midi": 60}, {"start_s": 1, "dur_s": 1, "midi": 64}]))
    assert cli.main(["sing", wav, "--melody", str(mel), "--relative"]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["mode"] == "relative" and abs(out["transposition_semitones"] - 4) < 0.1
    s = out["summary"]
    assert s["voiced"] == 2 and s["hits"] == s["voiced"] and s["total"] == 2
    assert cli.main(["sing", wav, "--melody", str(mel)]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["mode"] == "exact" and out["transposition_cents"] is None and out["summary"]["hits"] == 0


def _results(errs):
    from vc_analysis.singing import NoteResult
    return [NoteResult(Note(i, 1.0, 60), e, False) for i, e in enumerate(errs)]


def _relative_hits(errs):
    from vc_analysis import singing
    exact = _results(errs)
    t = singing.estimate_transposition(exact)
    return t, [abs(singing.fold_cents(e - t)) <= 50 for e in errs]


def test_transposition_even_split_at_fold_boundary():
    t, hits = _relative_hits([590, -590, 595, -595])
    assert t != 0 and all(hits)


def test_transposition_two_notes_keeps_zero_error_hit():
    t, hits = _relative_hits([0, 200])
    assert hits[0]


def test_align_ignores_isolated_blip_and_short_runs():
    from vc_analysis.singing import align_notes
    times = [i * 0.01 for i in range(300)]
    hz = [None] * 300
    hz[10] = 100.0  # click / blip at t=0.1
    for i in range(100, 200):
        hz[i] = 220.0
    (n,) = align_notes(F0Track(times, hz), [Note(0.0, 1, 57)])
    assert abs(n.start_s - 1.0) < 1e-9
    short = [220.0 if i % 10 < 3 else None for i in range(300)]  # longest run: 3 frames
    assert align_notes(F0Track(times, short), [Note(0.5, 1, 57)])[0].start_s == 0.5


def test_gate_keeps_quiet_sung_note(tmp_path):
    import wave
    import numpy as np
    from vc_analysis.singing import align_notes, midi_to_hz
    sr = 16000
    t = np.arange(sr) / sr
    midis, amps = [60, 64, 67], [0.4, 0.4 * 10 ** (-15 / 20), 0.4]  # middle note 15 dB down
    x = np.concatenate([a * np.sin(2 * np.pi * midi_to_hz(m) * t) for m, a in zip(midis, amps)])
    wav = str(tmp_path / "q.wav")
    with wave.open(wav, "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(sr)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    tr = extract_f0(wav, ceiling=1100.0, min_db_below_peak=20.0)
    res = score_notes(tr, align_notes(tr, [Note(i, 1.0, m) for i, m in enumerate(midis)]))
    assert all(r.hit for r in res), [r.median_cents_error for r in res]


def test_hum_22db_down_fixed_by_gate_20(tmp_path, capsys):
    from synth import make_hum_then_tone
    from vc_analysis.singing import align_notes
    wav = str(tmp_path / "hum22.wav")
    make_hum_then_tone(wav, hum_amp=0.5 * 10 ** (-22 / 20))
    note = [Note(0.0, 1.0, 57)]
    raw = extract_f0(wav, ceiling=1100.0)
    assert align_notes(raw, note)[0].start_s < 0.2  # ungated: hum taken as the onset
    gated = extract_f0(wav, ceiling=1100.0, min_db_below_peak=20.0)
    assert abs(align_notes(gated, note)[0].start_s - 1.0) < 0.1
    mel = tmp_path / "m.json"
    mel.write_text(json.dumps([{"start_s": 0, "dur_s": 1, "midi": 57}]))
    assert cli.main(["sing", wav, "--melody", str(mel)]) == 0
    assert json.loads(capsys.readouterr().out)["notes"][0]["hit"]


def test_gate_drops_note_22db_down(tmp_path):
    import wave
    import numpy as np
    from vc_analysis.singing import align_notes, midi_to_hz
    sr = 16000
    t = np.arange(sr) / sr
    midis, amps = [60, 64, 67], [0.4, 0.4 * 10 ** (-22 / 20), 0.4]
    x = np.concatenate([a * np.sin(2 * np.pi * midi_to_hz(m) * t) for m, a in zip(midis, amps)])
    wav = str(tmp_path / "q.wav")
    with wave.open(wav, "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(sr)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    tr = extract_f0(wav, ceiling=1100.0, min_db_below_peak=20.0)
    res = score_notes(tr, align_notes(tr, [Note(i, 1.0, m) for i, m in enumerate(midis)]))
    assert res[1].median_cents_error is None and res[0].hit and res[2].hit  # documents the limit
