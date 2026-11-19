export type Scenario = "target" | "hollow" | "pressed" | "heavy" | "alternate" | "silence";
export const SCENARIOS: Scenario[] = ["target", "hollow", "pressed", "heavy", "alternate", "silence"];

export interface SimReading {
  hz: number | null;
  x: number | null;
  levelDb: number;
}

const wob = (t: number, amp: number) => amp * Math.sin(t * 2.3);

/** Deterministic fake voice for demos and screenshots; no randomness. */
export function simulate(s: Scenario, tSec: number): SimReading {
  const lvl = -30 + wob(tSec, 2);
  switch (s) {
    case "target":
      return { hz: 210 + wob(tSec, 6), x: 0.7 + wob(tSec * 0.7, 0.04), levelDb: lvl };
    case "hollow":
      return { hz: 310 + wob(tSec, 15), x: 0.2 + wob(tSec * 0.7, 0.04), levelDb: lvl };
    case "pressed":
      return { hz: 115 + wob(tSec, 6), x: 0.88 + wob(tSec * 0.7, 0.04), levelDb: lvl };
    case "heavy":
      return { hz: 115 + wob(tSec, 6), x: 0.2 + wob(tSec * 0.7, 0.04), levelDb: lvl };
    case "alternate":
      // x 0.2..0.8 with an 8 s period (4 s per sweep), starting dark
      return { hz: 200 + wob(tSec, 3), x: 0.5 - 0.3 * Math.cos((tSec / 4) * Math.PI), levelDb: lvl };
    case "silence":
      return { hz: null, x: null, levelDb: -90 };
  }
}
