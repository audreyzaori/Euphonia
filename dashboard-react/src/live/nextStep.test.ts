import { describe, expect, it } from "vitest";
import { nextStep } from "./nextStep";

describe("nextStep", () => {
  it("is null with no reading", () => {
    expect(nextStep({ pitchHz: null, resonance: null })).toBeNull();
    expect(nextStep({ pitchHz: null, resonance: "none" })).toBeNull();
  });
  it("points a dark reading toward bright", () => {
    expect(nextStep({ pitchHz: 180, resonance: "toward-dark" })).toContain("bright");
  });
  it("never grades", () => {
    for (const r of ["toward-dark", "middle", "toward-bright"] as const) {
      expect(nextStep({ pitchHz: 180, resonance: r })).not.toMatch(/should|wrong|bad/i);
    }
  });
});
