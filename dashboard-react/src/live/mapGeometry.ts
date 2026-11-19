import { logFraction } from "./livePitch";

export interface MapGoal {
  pitchBand?: [number, number];
  xBand?: [number, number];
  capHz?: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** x 0..1 left to right; high pitch at the top; log pitch scale; clamped to the canvas. */
export function mapPoint(
  hz: number,
  x: number,
  range: [number, number],
  w: number,
  h: number,
): { px: number; py: number } {
  return {
    px: clamp01(x) * w,
    py: h - clamp01(logFraction(hz, range[0], range[1])) * h,
  };
}

export function overCap(hz: number | null, goal: MapGoal | undefined): boolean {
  return hz !== null && goal?.capHz !== undefined && hz > goal.capHz;
}

/** True with no goal; a reading that a constraint needs but is missing counts as outside. */
export function inGoal(hz: number | null, x: number | null, goal: MapGoal | undefined): boolean {
  if (!goal) return true;
  const { pitchBand, xBand, capHz } = goal;
  if ((pitchBand || capHz !== undefined) && hz === null) return false;
  if (xBand && x === null) return false;
  if (overCap(hz, goal)) return false;
  if (pitchBand && (hz! < pitchBand[0] || hz! > pitchBand[1])) return false;
  if (xBand && (x! < xBand[0] || x! > xBand[1])) return false;
  return true;
}

/** Ring buffer to canvas points: oldest sample at x = 0, NaN becomes a gap (null), pitch clamped to the canvas. */
export function tracePoints(
  buf: Float32Array,
  range: [number, number],
  w: number,
  h: number,
): ({ x: number; y: number } | null)[] {
  return Array.from(buf, (f, i) =>
    Number.isNaN(f) ? null : { x: (i / (buf.length - 1)) * w, y: mapPoint(f, 0, range, w, h).py },
  );
}

/** Bottom y of a label of height h, kept `inset` px inside a canvas of height H. With lineY, a label that would
 * collide with the top edge is drawn just below that line instead. */
export function clampLabelY(bottom: number, h: number, H: number, inset: number, lineY?: number): number {
  const b = lineY !== undefined && bottom - h < inset ? lineY + 3 + h : bottom;
  return Math.min(Math.max(b, inset + h), H - inset);
}

/** Keeps a dot of radius r fully inside a w x h area. clampedX is -1/1 when the point sat at the left/right edge. */
export function clampDot(px: number, py: number, r: number, w: number, h: number): { px: number; py: number; clampedX: -1 | 0 | 1 } {
  const clampedX = px <= 0 ? -1 : px >= w ? 1 : 0;
  return { px: Math.min(Math.max(px, r), w - r), py: Math.min(Math.max(py, r), h - r), clampedX };
}
