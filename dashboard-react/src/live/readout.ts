import { t } from "../i18n";

// Plain-language reading of the live dark/bright position (x: 0 = dark edge, 1 = bright edge).
export type ResonanceWord = "none" | "toward-dark" | "middle" | "toward-bright";

export function resonanceWord(x: number | null): ResonanceWord {
  if (x === null) return "none";
  return x < 0.4 ? "toward-dark" : x > 0.6 ? "toward-bright" : "middle";
}

// On-screen text for the reading, shared by the map caption and the Live "dark or bright" card.
export function resonanceLabel(x: number | null): string {
  switch (resonanceWord(x)) {
    case "none": return t("no voice detected");
    case "toward-dark": return t("toward dark");
    case "toward-bright": return t("toward bright");
    default: return t("in the middle");
  }
}

export const METER_MIN_DB = -70; // level shown at the left end of the mic meter
export const levelFraction = (db: number): number => Math.min(1, Math.max(0, (db - METER_MIN_DB) / -METER_MIN_DB));
