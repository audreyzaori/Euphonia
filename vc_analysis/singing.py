import math
import statistics
from dataclasses import dataclass

from vc_analysis.pitch import F0Track


@dataclass
class Note:
    start_s: float
    dur_s: float
    midi: float


@dataclass
class NoteResult:
    note: Note
    median_cents_error: float | None  # signed: positive = sharp; None = no voice heard
    hit: bool


def midi_to_hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def hz_to_midi(hz: float) -> float:
    return 69 + 12 * math.log2(hz / 440.0)


def score_notes(track: F0Track, notes: list[Note], tolerance_cents: float = 50.0) -> list[NoteResult]:
    results = []
    for n in notes:
        target = midi_to_hz(n.midi)
        errs = [
            1200 * math.log2(h / target)
            for t, h in zip(track.times, track.hz)
            if h is not None and n.start_s <= t < n.start_s + n.dur_s
        ]
        if not errs:
            results.append(NoteResult(n, None, False))
            continue
        med = statistics.median(errs)
        results.append(NoteResult(n, med, abs(med) <= tolerance_cents))
    return results


def vocal_range(track: F0Track) -> tuple[float, float]:
    """5th and 95th percentile of voiced Hz (trims pitch-tracker outliers)."""
    voiced = sorted(h for h in track.hz if h is not None)
    pick = lambda q: voiced[round(q * (len(voiced) - 1))]
    return pick(0.05), pick(0.95)
