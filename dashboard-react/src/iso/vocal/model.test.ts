import { describe, expect, it } from "vitest";
import { brightnessTag, formatPoseReadout, normalizeBreath, normalizePitch, poseFromLive } from "./model";

describe("vocal bench model", () => {
  it("normalizes speech and singing pitch on a log scale", () => {
    expect(normalizePitch(null, "speech")).toBeCloseTo(0.45, 5);
    expect(normalizePitch(80, "speech")).toBeCloseTo(0, 5);
    expect(normalizePitch(400, "speech")).toBeCloseTo(1, 5);
    expect(normalizePitch(200, "speech")).toBeGreaterThan(0.5);
    expect(normalizePitch(100, "singing")).toBeCloseTo(0, 5);
    expect(normalizePitch(1100, "singing")).toBeCloseTo(1, 5);
  });

  it("clamps breath airflow to 0 when inactive or silent", () => {
    expect(normalizeBreath(-20, false)).toBe(0);
    expect(normalizeBreath(-70, true)).toBe(0);
    expect(normalizeBreath(-10, true)).toBe(1);
    expect(normalizeBreath(-36, true)).toBeCloseTo(0.5, 5);
  });

  it("maps live readings to brightness, pitch, and breath pose", () => {
    const pose = poseFromLive({ hz: 220, x: 0.78, levelDb: -24, range: "speech", active: true });
    expect(pose.voiced).toBe(true);
    expect(pose.brightness).toBeCloseTo(0.78, 5);
    expect(pose.pitchNorm).toBeGreaterThan(0.6);
    expect(pose.breath).toBeCloseTo(0.75, 5);
  });

  it("supports whisper-only mode when x is present without pitch", () => {
    const pose = poseFromLive({ hz: null, x: 0.85, levelDb: -30, range: "speech", active: true, xOnly: true });
    expect(pose.voiced).toBe(true);
    expect(pose.brightness).toBeCloseTo(0.85, 5);
  });

  it("formats tabular readout and brightness tags", () => {
    expect(brightnessTag(0.2)).toBe("dark");
    expect(brightnessTag(0.5)).toBe("middle");
    expect(brightnessTag(0.85)).toBe("bright");
    const labels = { idle: "Idle", dark: "dark", middle: "middle", bright: "bright", larynx: "larynx" };
    const pose = poseFromLive({ hz: 212, x: 0.75, levelDb: -24, range: "speech", active: true });
    expect(formatPoseReadout(212, pose, labels)).toBe("212 Hz · bright · larynx +9 mm");
    expect(formatPoseReadout(null, { ...pose, voiced: false }, labels)).toBe("Idle · bright · larynx +9 mm");
  });
});
