// Guided calibration: pure step and capture logic (no audio, no storage beyond the dismissed flag).
import { LEVEL_GATE_DB, medianOf, validEdges, type Calibration, type Edges } from "./calibration";

export type CalStep = "distance" | "dark" | "bright" | "result";
export interface Reading { voiced: boolean; levelDb: number; raw: number | null }
export interface Capture {
  kind: "distance" | "brightness";
  voicedMs: number;
  silentMs: number;
  values: number[]; // levels (distance) or raw brightness (dark/bright), current run only
  done: boolean;
}

export const CAPTURE_MS = 3000;
export const RESET_AFTER_SILENCE_MS = 1000;
const DISMISS_KEY = "vc:calibrationDismissed";

const ORDER: CalStep[] = ["distance", "dark", "bright", "result"];
export const nextStep = (s: CalStep): CalStep => ORDER[Math.min(ORDER.indexOf(s) + 1, ORDER.length - 1)];
export const prevStep = (s: CalStep): CalStep => ORDER[Math.max(ORDER.indexOf(s) - 1, 0)];

export const newCapture = (kind: Capture["kind"]): Capture => ({ kind, voicedMs: 0, silentMs: 0, values: [], done: false });

export function captureStep(s: Capture, r: Reading, dtMs: number): Capture {
  if (s.done) return s;
  const good = r.voiced && r.levelDb >= LEVEL_GATE_DB && (s.kind === "distance" || r.raw !== null);
  if (good) {
    const v = s.kind === "distance" ? r.levelDb : (r.raw as number);
    const voicedMs = s.voicedMs + dtMs;
    return { ...s, voicedMs, silentMs: 0, values: [...s.values, v], done: voicedMs >= CAPTURE_MS };
  }
  const silentMs = s.silentMs + dtMs;
  return silentMs >= RESET_AFTER_SILENCE_MS ? { ...s, voicedMs: 0, silentMs: 0, values: [] } : { ...s, silentMs };
}

export const progress = (s: Capture): number => Math.min(1, s.voicedMs / CAPTURE_MS);

export type Problem = "none" | "too-close" | "too-few";
export interface WizardResult { refLevelDb: number | null; edges: Edges | null; problem: Problem }

export function resultFromCaptures(c: { levels: number[]; darkRaws: number[]; brightRaws: number[] }): WizardResult {
  const refLevelDb = medianOf(c.levels);
  const dark = medianOf(c.darkRaws);
  const bright = medianOf(c.brightRaws);
  if (dark === null || bright === null) return { refLevelDb, edges: null, problem: "too-few" };
  if (!validEdges(dark, bright)) return { refLevelDb, edges: null, problem: "too-close" };
  return { refLevelDb, edges: { dark, bright }, problem: "none" };
}

export const shouldAutoOpen = (c: Calibration, dismissed: boolean): boolean =>
  c.refLevelDb === null && c.edges === null && !dismissed;

export function loadDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveDismissed(): void {
  try {
    localStorage.setItem(DISMISS_KEY, "1");
  } catch {
    /* it just reopens next time */
  }
}
