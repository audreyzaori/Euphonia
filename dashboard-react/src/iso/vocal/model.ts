import type { LiveRange } from "../../live/livePitch";

export interface VocalInput {
  hz: number | null;
  x: number | null;
  levelDb: number;
  range: LiveRange;
  active: boolean;
  xOnly?: boolean;
}

export interface VocalPose {
  brightness: number; // 0 = dark / long tract, 1 = bright / short tract
  pitchNorm: number; // 0 = low end of range, 1 = high end of range
  breath: number; // 0 = silent, 1 = full airflow
  voiced: boolean;
}

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

export function normalizePitch(hz: number | null, range: LiveRange): number {
  if (hz === null || !Number.isFinite(hz) || hz <= 0) return 0.45;
  const [lo, hi] = range === "singing" ? [100, 1100] : [80, 400];
  const u = (Math.log2(hz) - Math.log2(lo)) / (Math.log2(hi) - Math.log2(lo));
  return clamp(u, 0, 1);
}

export function normalizeBreath(levelDb: number, active: boolean): number {
  if (!active || !Number.isFinite(levelDb)) return 0;
  return clamp((levelDb + 60) / 48, 0, 1);
}

export function poseFromLive(input: VocalInput): VocalPose {
  const hasPitch = input.active && input.hz !== null;
  const hasRes = input.active && input.x !== null;
  const voiced = hasPitch || (Boolean(input.xOnly) && hasRes);
  return {
    brightness: input.x !== null && Number.isFinite(input.x) ? clamp(input.x, 0, 1) : 0.5,
    pitchNorm: normalizePitch(hasPitch ? input.hz : null, input.range),
    breath: normalizeBreath(input.levelDb, voiced),
    voiced,
  };
}

export function brightnessTag(brightness: number): "dark" | "middle" | "bright" {
  if (brightness < 0.4) return "dark";
  if (brightness > 0.6) return "bright";
  return "middle";
}

export function formatPoseReadout(
  hz: number | null,
  pose: VocalPose,
  labels: { idle: string; dark: string; middle: string; bright: string; larynx: string },
): string {
  const zone = labels[brightnessTag(pose.brightness)];
  const mm = Math.round(pose.brightness * 12);
  if (hz !== null && Number.isFinite(hz) && pose.voiced) {
    return `${Math.round(hz)} Hz · ${zone} · ${labels.larynx} +${mm} mm`;
  }
  return `${labels.idle} · ${zone} · ${labels.larynx} +${mm} mm`;
}
