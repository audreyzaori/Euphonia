import wave

import numpy as np


def _write(path, x, sr):
    x = x / max(np.abs(x).max(), 1e-9) * 0.5 if x.any() else x
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def make_tone(path, hz, secs=1.0, sr=16000):
    """Harmonic tone (5 harmonics); hz=0 writes silence."""
    t = np.arange(int(secs * sr)) / sr
    x = sum(np.sin(2 * np.pi * hz * k * t) / k for k in range(1, 6)) if hz else np.zeros_like(t)
    _write(path, np.asarray(x, dtype=float), sr)


def make_vowel(path, f0, formants, secs=1.0, sr=16000):
    """Pulse train at f0 through three second-order resonators (bandwidth 80 Hz)."""
    x = np.zeros(int(secs * sr))
    x[(np.arange(0, len(x), sr / f0)).astype(int)] = 1.0
    for f in formants:
        r = np.exp(-np.pi * 80 / sr)
        a1, a2 = -2 * r * np.cos(2 * np.pi * f / sr), r * r
        y = np.zeros_like(x)
        for n in range(len(x)):
            y[n] = x[n] - a1 * (y[n - 1] if n > 0 else 0) - a2 * (y[n - 2] if n > 1 else 0)
        x = y
    _write(path, x, sr)


def make_hum_then_tone(path, hum_hz=100.0, hum_amp=0.02, tone_hz=220.0, tone_amp=0.5, secs_each=1.0, sr=16000):
    """(hum_amp 0.02 = 28 dB below the tone: Praat calls 0.015 and below unvoiced) secs_each of a quiet sine, then secs_each of a loud sine; 16-bit mono, NOT normalized."""
    t = np.arange(int(secs_each * sr)) / sr
    x = np.concatenate((hum_amp * np.sin(2 * np.pi * hum_hz * t), tone_amp * np.sin(2 * np.pi * tone_hz * t)))
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((x * 32767).astype("<i2").tobytes())
