"""Commands dispatched from analyze.py: each prints one JSON object on stdout."""
import argparse
import json
import os
from pathlib import Path

import analyze
from vc_analysis.match import contour_for_display, contour_match
from vc_analysis.pitch import extract_f0, wav_for
from vc_analysis.reference import NoVoicedSpeech, build_reference, load_reference
from vc_analysis.singing import Note, align_notes, hz_to_midi, score_notes, score_notes_relative, vocal_range


def _reference(argv: list[str]) -> dict:
    ap = argparse.ArgumentParser(prog="analyze.py reference")
    ap.add_argument("path")
    ap.add_argument("--label", required=True)
    ap.add_argument("--store-dir", required=True)
    a = ap.parse_args(argv)
    target = build_reference(a.path, a.label, a.store_dir)
    final = Path(a.store_dir) / f"{target.id}.json"
    tmp = final.with_name(final.name + ".tmp")  # a crash mid-write must not leave a truncated target
    tmp.write_text(json.dumps(target.to_dict()))
    os.replace(tmp, final)
    return target.to_dict()


TAKE_GATE_DB = 20.0  # Praat already unvoices below ~-30 dB, so 25 protected only a thin band; 20 keeps a 15 dB-quiet note


def _take_track(path: str, gate_db: float | None = None):
    with wav_for(path) as wav:
        return extract_f0(str(wav), ceiling=1100.0, min_db_below_peak=gate_db)  # gate: hum/clicks (sing/range only); singing goes well above analyze.py's 500 Hz


def _range(track) -> dict:
    if not any(h is not None for h in track.hz):
        raise NoVoicedSpeech("No voiced sound found in this take.")
    lo, hi = vocal_range(track)
    return {"low_hz": analyze.clean(lo), "high_hz": analyze.clean(hi),
            "low_midi": analyze.clean(hz_to_midi(lo)), "high_midi": analyze.clean(hz_to_midi(hi))}


def _sing(argv: list[str]) -> dict:
    ap = argparse.ArgumentParser(prog="analyze.py sing")
    ap.add_argument("path")
    ap.add_argument("--melody", required=True)
    ap.add_argument("--relative", action="store_true")
    a = ap.parse_args(argv)
    notes = [Note(float(n["start_s"]), float(n["dur_s"]), float(n["midi"]))
             for n in json.loads(Path(a.melody).read_text())]
    track = _take_track(a.path, TAKE_GATE_DB)
    aligned = align_notes(track, notes)
    results, trans = score_notes_relative(track, aligned) if a.relative else (score_notes(track, aligned), None)
    errs = [abs(r.median_cents_error) for r in results if r.median_cents_error is not None]
    try:
        rng = _range(track)
    except NoVoicedSpeech:
        rng = None
    return {"notes": [{"start_s": r.note.start_s, "dur_s": r.note.dur_s, "midi": r.note.midi,
                       "median_cents_error": analyze.clean(r.median_cents_error), "hit": r.hit}
                      for r in results],
            "range": rng,
            "mode": "relative" if trans is not None else "exact",
            "transposition_cents": analyze.clean(trans),
            "transposition_semitones": analyze.clean(trans / 100) if trans is not None else None,
            "summary": {"hits": sum(r.hit for r in results), "voiced": len(errs), "total": len(results),
                        "mean_abs_cents": analyze.clean(sum(errs) / len(errs)) if errs else None}}


def _range_cmd(argv: list[str]) -> dict:
    ap = argparse.ArgumentParser(prog="analyze.py range")
    ap.add_argument("path")
    return _range(_take_track(ap.parse_args(argv).path, TAKE_GATE_DB))


def _match(argv: list[str]) -> dict:
    ap = argparse.ArgumentParser(prog="analyze.py match")
    ap.add_argument("path")
    ap.add_argument("--reference", required=True)
    a = ap.parse_args(argv)
    ref = load_reference(a.reference)
    track = _take_track(a.path)  # not gated: speech phrases keep quiet endings, like the ungated reference clips
    m = contour_match(track, ref)
    return {"offset_semitones": analyze.clean(m.offset_semitones),
            "shape_error_semitones": analyze.clean(m.shape_error_semitones),
            "contour_st": contour_for_display(track)}


COMMANDS = {"reference": _reference, "sing": _sing, "range": _range_cmd, "match": _match}


def main(argv: list[str]) -> int:
    try:
        out = COMMANDS[argv[0]](argv[1:])
    except SystemExit as e:  # argparse errors
        return int(e.code or 0)
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        return 1
    print(json.dumps(out))
    return 0
