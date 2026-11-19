import { expect, test } from "vitest";
import { PITCH_BAND_HZ } from "./lessons";
import { drillGoal } from "./drillGoals";

test("pitchHold", () =>
  expect(drillGoal("pitchHold")).toEqual({ goal: { pitchBand: PITCH_BAND_HZ, capHz: 349.2 }, xOnly: false }));
test("resonanceHold", () =>
  expect(drillGoal("resonanceHold")).toEqual({
    goal: { pitchBand: PITCH_BAND_HZ, capHz: 349.2, xBand: [0.6, 1] },
    xOnly: false,
  }));
test("whisperSiren", () => expect(drillGoal("whisperSiren")).toEqual({ goal: { xBand: [0, 1] }, xOnly: true }));
test("intonation", () =>
  expect(drillGoal("intonation")).toEqual({ goal: { pitchBand: PITCH_BAND_HZ, capHz: 349.2 }, xOnly: false }));
