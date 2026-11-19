import math
import shutil
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path

import parselmouth

import analyze


class FfmpegMissing(Exception):
    pass


@contextmanager
def wav_for(path):
    """Yield a wav for `path`; non-wav input is converted and its temp folder removed afterwards."""
    src = Path(path)
    if src.suffix.lower() == ".wav":
        yield src
        return
    try:
        wav = analyze.to_wav_mono(src)  # removes its own temp folder if it fails
    except FileNotFoundError as e:
        raise FfmpegMissing(
            "ffmpeg not found - install ffmpeg or stage electron/resources/ffmpeg/ffmpeg.exe; "
            "wav files work without it"
        ) from e
    try:
        yield wav
    finally:
        shutil.rmtree(wav.parent, ignore_errors=True)


@dataclass
class F0Track:
    times: list[float]
    hz: list[float | None]  # None = unvoiced


def extract_f0(path: str, floor: float = 75.0, ceiling: float = 1100.0,
               min_db_below_peak: float | None = None) -> F0Track:
    """With min_db_below_peak set, voiced frames quieter than (90th-percentile voiced-frame level - that many dB) become None."""
    sound = parselmouth.Sound(path)
    pitch = sound.to_pitch(pitch_floor=floor, pitch_ceiling=ceiling)
    times = [float(t) for t in pitch.xs()]
    hz = [float(f) if f > 0 else None for f in pitch.selected_array["frequency"]]
    if min_db_below_peak is not None:
        intensity = sound.to_intensity(minimum_pitch=floor)
        db = [intensity.get_value(t) if h is not None else None for t, h in zip(times, hz)]
        db = [None if d is None or math.isnan(d) else d for d in db]  # NaN = outside the intensity range
        valid = [d for d in db if d is not None]
        if valid:
            # reference = 90th-percentile level so a short loud burst cannot gate out the take
            cut = sorted(valid)[int(0.90 * (len(valid) - 1))] - min_db_below_peak
            hz = [h if d is not None and d >= cut else None for h, d in zip(hz, db)]
        else:
            hz = [None] * len(hz)
    return F0Track(times=times, hz=hz)
