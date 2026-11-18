import { expect, test } from "vitest";
import { hzToCents, spectralCentroid } from "./livePitch";

test("same pitch is 0 cents", () => expect(hzToCents(440, 440)).toBe(0));
test("a semitone up is about 100 cents", () =>
  expect(Math.abs(hzToCents(466.16, 440) - 100)).toBeLessThan(0.5));
test("non-positive or non-finite input gives 0, not NaN", () => {
  expect(hzToCents(0, 440)).toBe(0);
  expect(hzToCents(-5, 440)).toBe(0);
  expect(hzToCents(NaN, 440)).toBe(0);
  expect(hzToCents(440, 0)).toBe(0);
});
test("single-bin spectrum centroid is that bin's frequency", () => {
  const mags = new Float32Array(1024); // fftSize 2048, bin = 48000/2048 Hz
  mags[100] = 3;
  expect(spectralCentroid(mags, 48000)).toBeCloseTo((100 * 48000) / 2048);
});
test("all-zero spectrum gives 0, not NaN", () => {
  const c = spectralCentroid(new Float32Array(1024), 48000);
  expect(c).toBe(0);
  expect(Number.isNaN(c)).toBe(false);
});
