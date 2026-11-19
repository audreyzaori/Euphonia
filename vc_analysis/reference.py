import hashlib
import json
import math
import re
import shutil
import statistics
from dataclasses import asdict, dataclass, fields
from pathlib import Path

import parselmouth
from parselmouth.praat import call

import analyze
from vc_analysis.pitch import extract_f0, wav_for

MIN_VOICED_SECS = 1.0
FLOOR, CEILING = 75.0, 1100.0


class NoVoicedSpeech(Exception):
    pass


@dataclass
class ReferenceTarget:
    id: str
    label: str
    f0_median: float
    f0_p10: float
    f0_p90: float
    f1: float | None  # None when no steady vowel frames were found
    f2: float | None
    f3: float | None
    contour_st: list[float]  # semitones relative to the median, voiced frames only
    source_path: str  # copy of the clip kept in the store dir

    def to_dict(self) -> dict:
        return asdict(self)


class BadReference(Exception):
    pass


def _num(v) -> bool:
    try:
        return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)
    except (OverflowError, TypeError):  # e.g. a 400-digit JSON integer
        return False


def load_reference(path: str) -> ReferenceTarget:
    """Load a stored target, turning any damage into one readable error."""
    bad = BadReference("This reference is damaged - import it again")
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):  # ValueError covers JSONDecodeError and UnicodeDecodeError
        raise bad from None
    if not isinstance(data, dict) or set(data) != {f.name for f in fields(ReferenceTarget)}:
        raise bad
    c = data["contour_st"]
    if (not all(isinstance(data[k], str) for k in ("id", "label", "source_path"))
            or not all(_num(data[k]) for k in ("f0_median", "f0_p10", "f0_p90"))
            or not all(data[k] is None or _num(data[k]) for k in ("f1", "f2", "f3"))
            or not (isinstance(c, list) and c and all(_num(v) for v in c))):
        raise bad
    return ReferenceTarget(**data)


def _quantile(xs: list[float], q: float) -> float:
    s = sorted(xs)
    return s[round(q * (len(s) - 1))]


def build_reference(path: str, label: str, store_dir) -> ReferenceTarget:
    src = Path(path)
    data = src.read_bytes()
    slug = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-")[:40].rstrip("-") or "target"
    tid = f"{slug}-{hashlib.sha1(data).hexdigest()[:6]}"

    # wav is read directly (no ffmpeg needed); anything else goes through ffmpeg
    with wav_for(src) as wav:
        sound = parselmouth.Sound(str(wav))
        if sound.n_channels > 1:
            sound = sound.convert_to_mono()
        track = extract_f0(str(wav), FLOOR, CEILING)
    voiced = [h for h in track.hz if h is not None]
    dt = track.times[1] - track.times[0] if len(track.times) > 1 else 0.0
    if len(voiced) * dt < MIN_VOICED_SECS:
        raise NoVoicedSpeech(f"Only {len(voiced) * dt:.1f} s of voiced sound found; need at least {MIN_VOICED_SECS:g} s.")

    median = statistics.median(voiced)
    pitch = call(sound, "To Pitch", 0.0, FLOOR, CEILING)
    f = analyze.vowel_formants(sound, pitch)

    store = Path(store_dir)
    store.mkdir(parents=True, exist_ok=True)
    dest = store / f"{tid}{src.suffix.lower()}"
    shutil.copyfile(src, dest)
    return ReferenceTarget(
        id=tid, label=label,
        f0_median=analyze.clean(median),
        f0_p10=analyze.clean(_quantile(voiced, 0.1)),
        f0_p90=analyze.clean(_quantile(voiced, 0.9)),
        f1=analyze.clean(f[1]), f2=analyze.clean(f[2]), f3=analyze.clean(f[3]),
        contour_st=[analyze.hz_to_st(h) - analyze.hz_to_st(median) for h in voiced],
        source_path=str(dest),
    )
