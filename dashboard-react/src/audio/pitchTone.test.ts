import { describe, expect, it } from "vitest";
import { midiToHz } from "./pitchTone";

describe("midiToHz", () => {
  it("maps A4 and middle C", () => {
    expect(midiToHz(69)).toBe(440);
    expect(midiToHz(60)).toBeCloseTo(261.63, 2);
    expect(midiToHz(81)).toBeCloseTo(880, 6);
  });
});
