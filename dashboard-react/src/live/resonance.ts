// Pitch-robust "resonance" (brightness) reading for the live pitch-vs-resonance map.
//
// Chosen by a synthetic spike (see resonance.test.ts for the signal model: harmonics with a
// -12 dB/oct tilt through F1 = 600 Hz and a movable F2). Pitch sensitivity ratio =
// |r(300,1500) - r(150,1500)| / |r(200,1800) - r(200,1200)|, pass bar <= 0.25:
//   (a) spectral centroid (livePitch.spectralCentroid)          7.197  FAIL (also F2 order wrong)
//   (c) centroid after a 900 Hz boxcar smoothing                 5.545  FAIL (also F2 order wrong)
//       centroid after a 600 Hz max (peak-hold) envelope         5.778  FAIL
//   (b) dB power ratio above/below 1500 Hz, 300-5000 Hz band     0.030  PASS  <- chosen
//       same, magnitude instead of power                         0.045  PASS
//       same, no band limit (0-24 kHz)                           0.307  FAIL
// Caveat: over a fine 150-300 Hz sweep the worst-case swing of (b) is ~1.27x the F2 shift,
// because narrow formants are sampled by sparse harmonics; smooth the output over time.
const SPLIT_HZ = 1500;
const LO_HZ = 300;
const HI_HZ = 5000;
const MIN_DB = -80; // dark-most value, also returned for silence
const MAX_DB = 80;

// Larger = brighter. mags: linear magnitudes, bin spacing sampleRate / (2 * mags.length).
export function resonanceRaw(mags: Float32Array, sampleRate: number): number {
  const binHz = sampleRate / (2 * mags.length);
  let above = 0;
  let below = 0;
  for (let i = Math.ceil(LO_HZ / binHz); i < mags.length && i * binHz <= HI_HZ; i++) {
    const e = mags[i] * mags[i];
    if (i * binHz >= SPLIT_HZ) above += e;
    else below += e;
  }
  if (!(above + below > 0)) return MIN_DB;
  return Math.min(MAX_DB, Math.max(MIN_DB, 10 * Math.log10(above / below)));
}

// Synthetic dark (F2 1200 Hz) and bright (F2 1800 Hz) voices at 200 Hz.
export const DEFAULT_EDGES = { dark: -50.9, bright: -32.1 };
