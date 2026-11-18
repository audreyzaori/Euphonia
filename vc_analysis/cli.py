"""Commands dispatched from analyze.py: each prints one JSON object on stdout."""
import argparse
import json
from pathlib import Path

import analyze
from vc_analysis.pitch import extract_f0
from vc_analysis.reference import NoVoicedSpeech, build_reference
from vc_analysis.singing import Note, hz_to_midi, score_notes, vocal_range


def _reference(argv: list[str]) -> dict:
    ap = argparse.ArgumentParser(prog="analyze.py reference")
    ap.add_argument("path")
    ap.add_argument("--label", required=True)
    ap.add_argument("--store-dir", required=True)
    a = ap.parse_args(argv)
    target = build_reference(a.path, a.label, a.store_dir)
    (Path(a.store_dir) / f"{target.id}.json").write_text(json.dumps(target.to_dict()))
    return target.to_dict()


def _take_track(path: str):
    src = Path(path)
    wav = src if src.suffix.lower() == ".wav" else analyze.to_wav_mono(src)
    return extract_f0(str(wav))  # default ceiling 1100 Hz: singing goes above speech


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
    a = ap.parse_args(argv)
    notes = [Note(float(n["start_s"]), float(n["dur_s"]), float(n["midi"]))
             for n in json.loads(Path(a.melody).read_text())]
    track = _take_track(a.path)
    results = score_notes(track, notes)
    try:
        rng = _range(track)
    except NoVoicedSpeech:
        rng = None
    return {"notes": [{"start_s": r.note.start_s, "dur_s": r.note.dur_s, "midi": r.note.midi,
                       "median_cents_error": analyze.clean(r.median_cents_error), "hit": r.hit}
                      for r in results],
            "range": rng}


def _range_cmd(argv: list[str]) -> dict:
    ap = argparse.ArgumentParser(prog="analyze.py range")
    ap.add_argument("path")
    return _range(_take_track(ap.parse_args(argv).path))


COMMANDS = {"reference": _reference, "sing": _sing, "range": _range_cmd}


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
