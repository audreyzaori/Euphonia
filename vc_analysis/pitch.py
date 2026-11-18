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


def extract_f0(path: str, floor: float = 75.0, ceiling: float = 1100.0) -> F0Track:
    pitch = parselmouth.Sound(path).to_pitch(pitch_floor=floor, pitch_ceiling=ceiling)
    f0 = pitch.selected_array["frequency"]
    return F0Track(
        times=[float(t) for t in pitch.xs()],
        hz=[float(f) if f > 0 else None for f in f0],
    )
