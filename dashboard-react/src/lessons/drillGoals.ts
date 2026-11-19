import type { MapGoal } from "../live/mapGeometry";
import { PITCH_BAND_HZ, type DrillKind } from "./lessons";

const CAP_HZ = 349.2;

export function drillGoal(kind: DrillKind): { goal: MapGoal; xOnly: boolean } {
  switch (kind) {
    case "pitchHold":
      return { goal: { pitchBand: PITCH_BAND_HZ, capHz: CAP_HZ }, xOnly: false };
    case "resonanceHold":
      return { goal: { pitchBand: PITCH_BAND_HZ, capHz: CAP_HZ, xBand: [0.6, 1] }, xOnly: false };
    case "whisperSiren":
      return { goal: { xBand: [0, 1] }, xOnly: true };
    case "intonation":
      return { goal: { pitchBand: PITCH_BAND_HZ, capHz: CAP_HZ }, xOnly: false };
  }
}
