import json

import numpy as np
import pytest

from synth import make_tone
from vc_analysis import cli
from vc_analysis.match import contour_match
from vc_analysis.pitch import F0Track
from vc_analysis.reference import NoVoicedSpeech, ReferenceTarget, build_reference

BASE_HZ = 200.0
SHAPE = 4 * np.sin(np.linspace(0, 2 * np.pi, 150))  # semitones, a rise-and-fall phrase


def _ref(shape=SHAPE) -> ReferenceTarget:
    c = shape - np.median(shape)
    return ReferenceTarget("r", "r", BASE_HZ * 2 ** (np.median(shape) / 12), 0, 0, None, None, None,
                           [float(v) for v in c], "")


def _track(st) -> F0Track:
    hz = [float(BASE_HZ * 2 ** (v / 12)) for v in st]
    return F0Track([i * 0.01 for i in range(len(hz))], hz)


def test_identical_contour():
    m = contour_match(_track(SHAPE), _ref())
    assert m.shape_error_semitones < 0.1
    assert abs(m.offset_semitones) < 0.1


def test_octave_up_is_offset_not_shape_error():
    m = contour_match(_track(SHAPE + 12), _ref())
    assert abs(m.offset_semitones - 12) < 0.5
    assert m.shape_error_semitones < 0.1


def test_slower_delivery_still_matches_shape():
    n = int(len(SHAPE) * 1.3)
    slow = np.interp(np.linspace(0, len(SHAPE) - 1, n), np.arange(len(SHAPE)), SHAPE)
    assert contour_match(_track(slow), _ref()).shape_error_semitones < 0.5


def test_unvoiced_user_raises():
    with pytest.raises(NoVoicedSpeech):
        contour_match(F0Track([0.0, 0.01, 0.02], [None, None, None]), _ref())


def test_cli_match_end_to_end(tmp_path, capsys):
    ref_wav, take = str(tmp_path / "r.wav"), str(tmp_path / "t.wav")
    make_tone(ref_wav, 200, secs=2.0)
    make_tone(take, 220, secs=2.0)
    t = build_reference(ref_wav, "r", tmp_path / "store")
    tj = tmp_path / "store" / f"{t.id}.json"
    tj.write_text(json.dumps(t.to_dict()))
    assert cli.main(["match", take, "--reference", str(tj)]) == 0
    out = json.loads(capsys.readouterr().out)
    assert abs(out["offset_semitones"] - 1.65) < 0.3
    assert out["shape_error_semitones"] < 0.5
    assert 0 < len(out["contour_st"]) <= 200


def test_empty_reference_contour_is_bad_reference():
    from vc_analysis.reference import BadReference
    ref = _ref()
    ref.contour_st = []
    with pytest.raises(BadReference):
        contour_match(_track(SHAPE), ref)
