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


# Ignore the first/last share of each note's window: scoops and transitions.
EDGE_TRIM = 0.15


ONSET_MIN_RUN = 5  # consecutive voiced frames that count as a real onset (not a click)


def align_notes(track: F0Track, notes: list[Note]) -> list[Note]:
    """Shift the melody so its first note starts at the take's first sustained voiced run."""
    onset, run = None, 0
    for i, h in enumerate(track.hz):
        run = run + 1 if h is not None else 0
        if run == ONSET_MIN_RUN:
            onset = track.times[i - ONSET_MIN_RUN + 1]
            break
    if onset is None or not notes:
        return notes
    d = onset - notes[0].start_s
    return [Note(n.start_s + d, n.dur_s, n.midi) for n in notes]


def score_notes(track: F0Track, notes: list[Note], tolerance_cents: float = 50.0) -> list[NoteResult]:
    results = []
    for n in notes:
        target = midi_to_hz(n.midi)
        lo, hi = n.start_s + EDGE_TRIM * n.dur_s, n.start_s + (1 - EDGE_TRIM) * n.dur_s
        errs = [
            1200 * math.log2(h / target)
            for t, h in zip(track.times, track.hz)
            if h is not None and lo <= t < hi
        ]
        if not errs:
            results.append(NoteResult(n, None, False))
            continue
        med = statistics.median(errs)
        results.append(NoteResult(n, med, abs(med) <= tolerance_cents))
    return results


def fold_cents(c: float) -> float:
    """Fold into [-600, 600): octave-equivalent error."""
    return ((c + 600) % 1200) - 600


def estimate_transposition(results: list[NoteResult]) -> float | None:
    errs = [fold_cents(r.median_cents_error) for r in results if r.median_cents_error is not None]
    return statistics.median_low(errs) if len(errs) >= 2 else None  # median_low: a real datum, not a mean across the fold


def score_notes_relative(track: F0Track, notes: list[Note], tolerance_cents: float = 50.0) -> tuple[list[NoteResult], float | None]:
    """Score after removing the sung key: errors shown are relative to the estimated transposition."""
    exact = score_notes(track, notes, tolerance_cents)
    t = estimate_transposition(exact)
    if t is None:
        return exact, None
    out = []
    for r in exact:
        if r.median_cents_error is None:
            out.append(r)
            continue
        e = fold_cents(r.median_cents_error - t)
        out.append(NoteResult(r.note, e, abs(e) <= tolerance_cents))
    return out, t


def vocal_range(track: F0Track) -> tuple[float, float]:
    """5th and 95th percentile of voiced Hz (trims pitch-tracker outliers)."""
    voiced = sorted(h for h in track.hz if h is not None)
    pick = lambda q: voiced[round(q * (len(voiced) - 1))]
    return pick(0.05), pick(0.95)
