import statistics
from dataclasses import dataclass

import numpy as np

import analyze
from vc_analysis.pitch import F0Track
from vc_analysis.reference import BadReference, NoVoicedSpeech, ReferenceTarget

MAX_POINTS = 300  # DTW is O(n*m); this keeps it to ~90k cells


@dataclass
class ContourMatch:
    offset_semitones: float  # user median minus reference median; positive = user higher
    shape_error_semitones: float  # mean |difference| along the DTW path, registers aligned


def _voiced_st(track: F0Track) -> list[float]:
    st = [analyze.hz_to_st(h) for h in track.hz if h is not None]
    if not st:
        raise NoVoicedSpeech("No voiced sound found in this take.")
    return st


def _thin(xs: np.ndarray) -> np.ndarray:
    return xs[:: -(-len(xs) // MAX_POINTS)]


def _dtw_mean_distance(a: np.ndarray, b: np.ndarray) -> float:
    cost = np.abs(a[:, None] - b[None, :])
    n, m = cost.shape
    acc = np.full((n + 1, m + 1), np.inf)
    acc[0, 0] = 0.0
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            acc[i, j] = cost[i - 1, j - 1] + min(acc[i - 1, j], acc[i, j - 1], acc[i - 1, j - 1])
    i, j, total, steps = n, m, 0.0, 0
    while i > 0 and j > 0:
        total += cost[i - 1, j - 1]
        steps += 1
        i, j = min(((i - 1, j), (i, j - 1), (i - 1, j - 1)), key=lambda p: acc[p])
    return total / steps


def contour_match(user: F0Track, ref: ReferenceTarget) -> ContourMatch:
    if not ref.contour_st:
        raise BadReference("This reference is damaged - import it again")
    st = _voiced_st(user)
    median = statistics.median(st)
    centred = _thin(np.array(st) - median)
    shape = _dtw_mean_distance(centred, _thin(np.array(ref.contour_st)))
    return ContourMatch(median - analyze.hz_to_st(ref.f0_median), shape)


def contour_for_display(track: F0Track, max_points: int = 200) -> list[float | None]:
    """Semitones relative to the user's median, thinned for the UI; None = unvoiced."""
    median = statistics.median(_voiced_st(track))
    k = -(-len(track.hz) // max_points)
    return [analyze.clean(analyze.hz_to_st(h) - median) if h is not None else None for h in track.hz[::k]]
