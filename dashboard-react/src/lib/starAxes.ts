import type { Recording, ReferenceVoice } from "../types";
import { t } from "../i18n";

// Flat metric values; null = not measured.
export interface StarValues {
  pitch: number | null; f2: number | null; weight: number | null; hnr: number | null;
  jitter: number | null; melody: number | null; landed: number | null;
}
export interface StarAxis { id: keyof StarValues; label: string; value: number | null; women: number | null; men: number | null }

// Ranges match the stat cards (lo/hi in App.tsx) or the zones' extremes where a card has none:
// pitch PITCH_ZONES 100-260, F2 F2_ZONES 1100-2200, melody MELODY_ZONES 0-7. inv = lower is better.
const RANGE: Record<keyof StarValues, { lo: number; hi: number; inv?: boolean }> = {
  pitch: { lo: 100, hi: 260 },
  f2: { lo: 1100, hi: 2200 },
  weight: { lo: 0, hi: 20, inv: true },
  hnr: { lo: 0, hi: 30 },
  jitter: { lo: 0, hi: 3, inv: true },
  melody: { lo: 0, hi: 7 },
  landed: { lo: 0, hi: 100 },
};

export function norm(v: number | null | undefined, lo: number, hi: number, inv = false): number | null {
  if (v == null || !Number.isFinite(v)) return null;
  const x = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return inv ? 1 - x : x;
}

export const recordingValues = (r: Recording): StarValues => ({
  pitch: r.pitch.mean_hz, f2: r.formants.f2_hz, weight: r.weight?.h1a3c_db ?? null,
  hnr: r.voice_quality.hnr_db, jitter: r.voice_quality.jitter_pct,
  melody: r.register?.in_register_semitones_sd ?? null, landed: r.register?.phrases_landed_pct ?? null,
});

const REF_PICK: Partial<Record<keyof StarValues, (r: ReferenceVoice) => number | null>> = {
  pitch: (r) => r.pitch.mean_hz, f2: (r) => r.formants.f2_hz, weight: (r) => r.weight.h1a3c_db,
  hnr: (r) => r.voice_quality.hnr_db, jitter: (r) => r.voice_quality.jitter_pct,
};

function refMean(refs: ReferenceVoice[], g: "f" | "m", id: keyof StarValues): number | null {
  const pick = REF_PICK[id];
  if (!pick) return null; // reference clips have no phrase data
  const xs = refs.filter((r) => r.gender === g).map(pick).filter((x): x is number => x != null);
  if (!xs.length) return null;
  const { lo, hi, inv } = RANGE[id];
  return norm(xs.reduce((a, b) => a + b, 0) / xs.length, lo, hi, inv);
}

export function starAxes(v: StarValues, refs: ReferenceVoice[]): StarAxis[] {
  const labels: Record<keyof StarValues, string> = {
    pitch: t("Pitch"), f2: t("Resonance"), weight: t("Weight"), hnr: t("Clarity"),
    jitter: t("Steadiness"), melody: t("Melody"), landed: t("Phrase endings"),
  };
  return (Object.keys(RANGE) as (keyof StarValues)[]).map((id) => {
    const { lo, hi, inv } = RANGE[id];
    return { id, label: labels[id], value: norm(v[id], lo, hi, inv), women: refMean(refs, "f", id), men: refMean(refs, "m", id) };
  });
}
