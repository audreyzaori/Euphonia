// Pure state machine for guided drills: ordered steps, each held for holdMs, repeated for N rounds.

export interface DrillStep {
  instruction: string;
  pitchBand?: [number, number];
  xBand?: [number, number];
  /** pitch must stay within 1 semitone of the pitch at the start of the round */
  holdPitch?: boolean;
  /** only drawn on the map as the upper limit */
  capHz?: number;
  holdMs: number;
}

export interface DrillState {
  round: number; // 0-based
  step: number; // 0-based
  heldMs: number;
  lastGoodMs: number | null;
  anchorHz: number | null;
  done: boolean;
}

export const GRACE_MS = 300;
const HOLD_SEMITONES = 1;

export const initialDrill: DrillState = { round: 0, step: 0, heldMs: 0, lastGoodMs: null, anchorHz: null, done: false };

export function feed(
  steps: DrillStep[],
  rounds: number,
  s: DrillState,
  sample: { hz: number | null; x: number | null },
  nowMs: number,
): DrillState {
  if (s.done || steps.length === 0) return s;
  const st = steps[s.step];
  const { hz, x } = sample;
  const needHz = steps.some((p) => p.pitchBand || p.holdPitch);
  let good = !(needHz && hz === null) && !(st.xBand && x === null);
  if (good && st.xBand) good = x! >= st.xBand[0] && x! <= st.xBand[1];
  if (good && st.pitchBand) good = hz! >= st.pitchBand[0] && hz! <= st.pitchBand[1];
  if (good && st.holdPitch && s.anchorHz !== null) good = Math.abs(12 * Math.log2(hz! / s.anchorHz)) <= HOLD_SEMITONES;

  if (!good) {
    // a short dropout keeps the hold; a longer one restarts it
    return s.lastGoodMs !== null && nowMs - s.lastGoodMs > GRACE_MS ? { ...s, heldMs: 0, lastGoodMs: null } : s;
  }
  const continuing = s.lastGoodMs !== null && nowMs - s.lastGoodMs <= GRACE_MS;
  const heldMs = continuing ? s.heldMs + (nowMs - s.lastGoodMs!) : 0;
  // the round's pitch is taken when its first step starts being held
  const anchorHz = s.step === 0 && !continuing ? hz : s.anchorHz;
  if (heldMs < st.holdMs) return { ...s, heldMs, lastGoodMs: nowMs, anchorHz };
  const next = { ...s, heldMs: 0, lastGoodMs: null, anchorHz };
  if (s.step + 1 < steps.length) return { ...next, step: s.step + 1 };
  return s.round + 1 < rounds ? { ...next, step: 0, round: s.round + 1, anchorHz: null } : { ...next, done: true };
}
