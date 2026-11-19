import os
from pathlib import Path
import json
import shutil
import subprocess
import sys

import numpy as np
import pytest

from synth import _write, make_tone, make_vowel
from vc_analysis.reference import NoVoicedSpeech, build_reference


def test_pitch_stats(tmp_path):
    p = str(tmp_path / "t.wav")
    make_tone(p, 200, secs=2.0)
    t = build_reference(p, "A Tone!", tmp_path / "store")
    assert abs(t.f0_median - 200) < 3
    assert t.f0_p10 <= t.f0_median <= t.f0_p90
    assert t.id.startswith("a-tone-") and len(t.id.split("-")[-1]) == 6
    assert (tmp_path / "store" / t.source_path.rsplit("\\", 1)[-1].rsplit("/", 1)[-1]).exists()
    assert abs(float(np.median(t.contour_st))) < 0.5


def test_values_rounded_no_nan(tmp_path):
    p = str(tmp_path / "v.wav")
    make_vowel(p, 180, (700, 1200, 2600), secs=1.5)
    t = build_reference(p, "r", tmp_path)
    for v in (t.f0_median, t.f0_p10, t.f0_p90, t.f1, t.f2, t.f3):
        assert v is not None and v == round(v, 2)


def test_formants(tmp_path):
    p = str(tmp_path / "v.wav")
    make_vowel(p, 180, (700, 1200, 2600), secs=1.5)
    t = build_reference(p, "vowel", tmp_path)
    assert t.f1 == pytest.approx(700, rel=0.15)


def test_long_label_slug_is_cut(tmp_path):
    p = str(tmp_path / "l.wav")
    make_vowel(p, 180, (700, 1200, 2600), secs=1.2)
    t = build_reference(p, "a" * 120, tmp_path / "store")
    assert len(t.id.rsplit("-", 1)[0]) <= 40 and len(t.id.rsplit("-", 1)[1]) == 6


def test_reference_handler_accepts_dash_label(tmp_path):
    from vc_analysis.cli import _reference
    p = str(tmp_path / "clip.wav")
    make_vowel(p, 180, (700, 1200, 2600), secs=1.5)
    store = tmp_path / "store"
    store.mkdir()
    assert _reference([p, "--label=-x", "--store-dir", str(store)])["label"] == "-x"


def test_reference_handler_writes_atomically(tmp_path):
    from vc_analysis.cli import _reference
    p = str(tmp_path / "clip.wav")
    make_vowel(p, 180, (700, 1200, 2600), secs=1.5)
    store = tmp_path / "store"
    store.mkdir()
    # a stale temp from a crashed run must not break the write
    probe = _reference([p, "--label", "x", "--store-dir", str(store)])
    (store / f"{probe['id']}.json.tmp").write_text("stale")
    out = _reference([p, "--label", "x", "--store-dir", str(store)])
    assert json.loads((store / f"{out['id']}.json").read_text())["id"] == out["id"]
    assert not list(store.glob("*.tmp"))


@pytest.mark.parametrize("kind", ["silence", "short", "noise"])
def test_no_voiced_speech_raises(tmp_path, kind):
    p = str(tmp_path / "x.wav")
    if kind == "silence":
        make_tone(p, 0, secs=2.0)
    elif kind == "short":
        make_tone(p, 200, secs=0.5)
    else:
        _write(p, np.random.default_rng(0).standard_normal(32000), 16000)
    with pytest.raises(NoVoicedSpeech):
        build_reference(p, "x", tmp_path)


def test_cli_reports_errors_as_json(tmp_path):
    p = str(tmp_path / "s.wav")
    make_tone(p, 0, secs=2.0)
    r = subprocess.run(
        [sys.executable, "analyze.py", "reference", p, "--label", "s", "--store-dir", str(tmp_path)],
        capture_output=True, text=True,
    )
    assert r.returncode != 0
    assert "error" in json.loads(r.stdout)


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="needs ffmpeg")
def test_stereo_mp3_input(tmp_path):
    w = str(tmp_path / "t.wav")
    make_tone(w, 200, secs=2.0)
    m = str(tmp_path / "t.mp3")
    subprocess.run(["ffmpeg", "-y", "-i", w, "-ac", "2", "-ar", "44100", m], check=True, capture_output=True)
    assert abs(build_reference(m, "mp3", tmp_path / "s").f0_median - 200) < 3


def test_legacy_cli_missing_ffmpeg_is_readable(tmp_path):
    clip = tmp_path / "t.webm"
    clip.write_bytes(b"not really audio")
    root = Path(__file__).resolve().parent.parent
    env = {**os.environ, "FFMPEG_BIN": str(tmp_path / "no-such-ffmpeg")}
    r = subprocess.run(
        [sys.executable, str(root / "analyze.py"), str(clip), "--label", "x", "--output-root", str(tmp_path / "out")],
        capture_output=True, text=True, env=env, encoding="utf-8",
    )
    assert r.returncode != 0
    assert "ffmpeg not found" in r.stderr and "Traceback" not in r.stderr


MSG = "This reference is damaged - import it again"


def _good() -> dict:
    return {"id": "r-abc123", "label": "r", "f0_median": 200.0, "f0_p10": 180.0, "f0_p90": 220.0,
            "f1": None, "f2": 1200.0, "f3": None, "contour_st": [0.0, 1.5, -1.0], "source_path": "x.wav"}


def _write_ref(tmp_path, data, raw=None) -> str:
    p = tmp_path / "r.json"
    p.write_text(raw if raw is not None else json.dumps(data))
    return str(p)


def test_load_reference_round_trips(tmp_path):
    from vc_analysis.reference import ReferenceTarget, load_reference
    d = _good()
    assert load_reference(_write_ref(tmp_path, d)) == ReferenceTarget(**d)
    assert load_reference(_write_ref(tmp_path, d)).to_dict() == d


def _without(k):
    d = _good()
    del d[k]
    return d


@pytest.mark.parametrize("data", [
    _without("f0_p10"),
    {**_good(), "extra": 1},
    {**_good(), "contour_st": []},
    {**_good(), "contour_st": "x"},
    {**_good(), "contour_st": [0.0, None]},
    {**_good(), "contour_st": [0.0, "1"]},
    {**_good(), "f0_median": "abc"},
    {**_good(), "f0_median": True},
    {**_good(), "f0_p90": float("nan")},
    {**_good(), "f1": "x"},
    {**_good(), "id": 5},
    [1, 2],
])
def test_load_reference_rejects_damaged(tmp_path, data):
    from vc_analysis.reference import BadReference, load_reference
    with pytest.raises(BadReference, match=MSG):
        load_reference(_write_ref(tmp_path, data))


def test_load_reference_rejects_truncated_and_missing(tmp_path):
    from vc_analysis.reference import BadReference, load_reference
    with pytest.raises(BadReference, match=MSG):
        load_reference(_write_ref(tmp_path, None, raw=json.dumps(_good())[:40]))
    with pytest.raises(BadReference, match=MSG):
        load_reference(str(tmp_path / "nope.json"))


def test_match_handler_reports_damaged_reference(tmp_path, capsys):
    from vc_analysis import cli
    take = str(tmp_path / "t.wav")
    make_tone(take, 220, secs=2.0)
    for data in ({**_good(), "extra": 1}, _without("f1"), {**_good(), "contour_st": []}):
        assert cli.main(["match", take, "--reference", _write_ref(tmp_path, data)]) == 1
        assert json.loads(capsys.readouterr().out) == {"error": MSG}


def test_load_reference_huge_integer_is_damaged_not_overflow(tmp_path):
    from vc_analysis.reference import BadReference, load_reference
    raw = json.dumps(_good()).replace('"f0_median": 200.0', '"f0_median": ' + "9" * 400)
    assert "9" * 400 in raw
    with pytest.raises(BadReference, match=MSG):
        load_reference(_write_ref(tmp_path, None, raw=raw))


def test_legacy_cli_ffmpeg_timeout_is_readable(tmp_path, monkeypatch, capsys):
    import subprocess

    import analyze
    clip = tmp_path / "t.webm"
    clip.write_bytes(b"junk")

    def boom(*a, **k):
        raise subprocess.TimeoutExpired(cmd="ffmpeg", timeout=k.get("timeout"))

    monkeypatch.setattr(analyze.subprocess, "run", boom)
    monkeypatch.setattr(sys, "argv", ["analyze.py", str(clip), "--label", "x", "--output-root", str(tmp_path / "out")])
    with pytest.raises(SystemExit) as e:
        analyze.main()
    assert isinstance(e.value.code, str) and "ffmpeg took too long" in e.value.code and "90 s" in e.value.code
