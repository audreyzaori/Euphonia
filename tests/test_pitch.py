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
