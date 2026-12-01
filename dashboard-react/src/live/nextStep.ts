import type { ResonanceWord } from "./readout";

// English keys (translated at the call site with t()); each line describes what is measured, never a grade.
const STEP: Partial<Record<ResonanceWord, string>> = {
  "toward-dark": "Try a slower, softer vowel and watch the dot move toward bright.",
  middle: "The dot sits in the middle. Hold the vowel steady and see where it settles.",
  "toward-bright": "Try a rounder, more relaxed vowel and watch the dot move toward dark.",
};

export function nextStep(reading: { pitchHz: number | null; resonance: ResonanceWord | null }): string | null {
  if (reading.pitchHz === null || reading.resonance === null) return null;
  return STEP[reading.resonance] ?? null;
}
