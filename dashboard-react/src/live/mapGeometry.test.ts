import { describe, expect, it } from "vitest";
import { inGoal, mapPoint, overCap } from "./mapGeometry";

describe("mapPoint", () => {
  const r: [number, number] = [100, 400];
  it("low-left corner is bottom-left", () => {
    const p = mapPoint(100, 0, r, 200, 100);
    expect(p.px).toBeCloseTo(0);
    expect(p.py).toBeCloseTo(100);
  });
  it("high-right corner is top-right", () => {
    const p = mapPoint(400, 1, r, 200, 100);
    expect(p.px).toBeCloseTo(200);
    expect(p.py).toBeCloseTo(0);
  });
  it("geometric mean sits mid-height (log scale)", () => {
    expect(mapPoint(200, 0.5, r, 200, 100).py).toBeCloseTo(50);
  });
  it("clamps out-of-range values", () => {
    const p = mapPoint(5000, 2, r, 200, 100);
    expect(p).toEqual({ px: 200, py: 0 });
    expect(mapPoint(1, -1, r, 200, 100)).toEqual({ px: 0, py: 100 });
  });
});

describe("inGoal / overCap", () => {
  it("no goal is true", () => expect(inGoal(150, 0.5, undefined)).toBe(true));
  it("inside is true", () =>
    expect(inGoal(200, 0.6, { pitchBand: [180, 250], xBand: [0.5, 1] })).toBe(true));
  it("below band is false", () => expect(inGoal(150, 0.6, { pitchBand: [180, 250] })).toBe(false));
  it("capHz exceeded is false", () => expect(inGoal(300, 0.5, { capHz: 250 })).toBe(false));
  it("null hz is false", () => expect(inGoal(null, 0.5, { pitchBand: [180, 250] })).toBe(false));
  it("overCap", () => {
    expect(overCap(300, { capHz: 250 })).toBe(true);
    expect(overCap(200, { capHz: 250 })).toBe(false);
    expect(overCap(null, { capHz: 250 })).toBe(false);
    expect(overCap(300, undefined)).toBe(false);
  });
});
