from dataclasses import dataclass

import parselmouth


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
