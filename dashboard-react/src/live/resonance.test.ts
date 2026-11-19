import { describe, expect, it } from "vitest";
import { DEFAULT_EDGES, resonanceRaw } from "./resonance";

const SR = 48000;
const BINS = 2048;
const BIN_HZ = SR / (2 * BINS);

// Second-order resonator magnitude: unity at DC, peak at F with bandwidth B.
const reson = (f: number, F: number, B: number) => (F * F) / Math.hypot(F * F - f * f, B * f);
const envelope = (f: number, f2: number) => reson(f, 600, 80) * reson(f, f2, 120);

// Synthetic magnitude spectrum: F1 fixed at 600 Hz, F2 = f2Hz.
// Voiced: harmonics of pitchHz with a -12 dB/octave source tilt, each spread over a few bins.
// Whisper: flat noise-like source (deterministic hash, no Math.random).
function synth(pitchHz: number, f2Hz: number, opts?: { whisper?: boolean }): Float32Array {
  const m = new Float32Array(BINS);
  if (opts?.whisper) {
    for (let i = 1; i < BINS; i++) {
      const h = Math.sin(i * 12.9898) * 43758.5453;
      m[i] = (0.5 + (h - Math.floor(h))) * envelope(i * BIN_HZ, f2Hz);
    }
    return m;
  }
  for (let k = 1; k * pitchHz < SR / 2; k++) {
    const f = k * pitchHz;
    const a = envelope(f, f2Hz) / (k * k);
    const c = f / BIN_HZ;
    for (let i = Math.max(0, Math.floor(c) - 3); i <= Math.min(BINS - 1, Math.ceil(c) + 3); i++)
      m[i] += a * Math.exp(-0.5 * (i - c) ** 2);
  }
  return m;
}

const r = (pitch: number, f2: number, opts?: { whisper?: boolean }) =>
  resonanceRaw(synth(pitch, f2, opts), SR);

describe("resonanceRaw", () => {
  it("pitch-only sweep moves resonanceRaw at most 0.25x of an F2 shift", () => {
    const pitchMove = Math.abs(r(300, 1500) - r(150, 1500));
    const f2Move = Math.abs(r(200, 1800) - r(200, 1200));
    expect(f2Move).toBeGreaterThan(0);
    expect(pitchMove).toBeLessThanOrEqual(0.25 * f2Move);
  });

  it.each([150, 220, 300])("brighter F2 gives a higher raw value at %i Hz", (pitch) => {
    expect(r(pitch, 1800)).toBeGreaterThan(r(pitch, 1200));
  });

  it("whisper: brighter F2 gives a higher raw value", () => {
    expect(r(0, 1800, { whisper: true })).toBeGreaterThan(r(0, 1200, { whisper: true }));
  });

  it("all-zero spectrum returns a finite number", () => {
    const v = resonanceRaw(new Float32Array(BINS), SR);
    expect(Number.isFinite(v)).toBe(true);
    expect(v).toBeLessThan(DEFAULT_EDGES.dark);
  });

  it("DEFAULT_EDGES match the synthetic dark and bright voices at 200 Hz", () => {
    expect(DEFAULT_EDGES.dark).toBeCloseTo(r(200, 1200), 0);
    expect(DEFAULT_EDGES.bright).toBeCloseTo(r(200, 1800), 0);
  });
});
