import { useEffect, useRef, useState } from "react";
import { clipBand, RANGE_HZ, type LiveRange } from "../live/livePitch";
import { inGoal, mapPoint, overCap, type MapGoal } from "../live/mapGeometry";
import { useThemeColors } from "../theme/ThemeProvider";

const W = 600;
const H = 320;
const PAD_L = 48; // room for Hz ticks
const PAD_B = 24; // room for the X words
const TAIL_LEN = 12; // about 0.6 s at 20 updates per second
const LABEL_MS = 1500; // screen-reader text refresh, far below the 20 Hz data rate
const TICKS: Record<LiveRange, number[]> = { speech: [100, 200, 400], singing: [110, 220, 440, 880] };

export interface LiveMapProps {
  hz: number | null;
  x: number | null;
  range: LiveRange;
  goal?: MapGoal;
  xOnly?: boolean;
  reducedMotion: boolean;
}

function describe(hz: number | null, x: number | null, xOnly: boolean): string {
  if (x === null) return "no voice detected";
  const res = x < 0.4 ? "toward dark" : x > 0.6 ? "toward bright" : "in the middle";
  if (xOnly || hz === null) return `resonance ${res}`;
  return `pitch about ${Math.round(hz / 10) * 10} Hz, resonance ${res}`;
}

export function LiveMap({ hz, x, range, goal, xOnly = false, reducedMotion }: LiveMapProps) {
  const colors = useThemeColors();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tail = useRef<{ hz: number; x: number }[]>([]);
  const latest = useRef({ hz, x });
  latest.current = { hz, x };
  const [label, setLabel] = useState("");

  useEffect(() => {
    const id = setInterval(() => setLabel(describe(latest.current.hz, latest.current.x, xOnly)), LABEL_MS);
    return () => clearInterval(id);
  }, [xOnly]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const pw = W - PAD_L;
    const ph = H - PAD_B;
    const rng = RANGE_HZ[range];
    const at = (f: number, rx: number) => {
      const p = mapPoint(f, rx, rng, pw, ph);
      return { px: PAD_L + p.px, py: xOnly ? ph / 2 : p.py };
    };

    // tail history: only while a point is shown, and never under reduced motion
    if (x === null || hz === null || reducedMotion) tail.current = [];
    else tail.current = [...tail.current, { hz, x }].slice(-TAIL_LEN);

    g.clearRect(0, 0, W, H);
    g.font = "12px sans-serif";

    // goal zone with a visible name
    if (goal) {
      const xb = goal.xBand ?? [0, 1];
      const pb = !xOnly && goal.pitchBand ? clipBand(goal.pitchBand[0], goal.pitchBand[1], rng[0], rng[1]) : null;
      const top = pb ? mapPoint(pb[1], 0, rng, pw, ph).py : 0;
      const bot = pb ? mapPoint(pb[0], 0, rng, pw, ph).py : ph;
      const gx = PAD_L + xb[0] * pw;
      g.globalAlpha = 0.25;
      g.fillStyle = colors.zoneFem;
      g.fillRect(gx, top, (xb[1] - xb[0]) * pw, bot - top);
      g.globalAlpha = 1;
      g.fillStyle = colors.accent;
      g.textAlign = "left";
      g.textBaseline = "top";
      g.fillText("goal", gx + 6, top + 4);
      if (!xOnly && goal.capHz !== undefined) {
        const cy = mapPoint(goal.capHz, 0, rng, pw, ph).py;
        g.strokeStyle = colors.accent;
        g.setLineDash([6, 4]);
        g.beginPath();
        g.moveTo(PAD_L, cy);
        g.lineTo(W, cy);
        g.stroke();
        g.setLineDash([]);
        g.textBaseline = "bottom";
        g.fillText("upper limit", PAD_L + 6, cy - 2);
      }
    }

    // axes words (Hz ticks are secondary)
    const ink = getComputedStyle(canvas).getPropertyValue("--ink-soft").trim() || colors.zoneNeutral;
    g.fillStyle = ink;
    g.textBaseline = "bottom";
    g.textAlign = "left";
    g.fillText("darker", PAD_L, H - 4);
    g.textAlign = "right";
    g.fillText("brighter", W - 4, H - 4);
    if (!xOnly) {
      g.textAlign = "left";
      g.textBaseline = "top";
      g.fillText("higher", 2, 2);
      g.textBaseline = "bottom";
      g.fillText("lower", 2, ph - 2);
      g.textAlign = "right";
      g.textBaseline = "middle";
      g.globalAlpha = 0.7;
      for (const t of TICKS[range]) {
        if (t <= rng[0] || t >= rng[1]) continue;
        g.fillText(`${t} Hz`, PAD_L - 4, mapPoint(t, 0, rng, pw, ph).py);
      }
      g.globalAlpha = 1;
    } else {
      g.strokeStyle = ink;
      g.globalAlpha = 0.4;
      g.beginPath();
      g.moveTo(PAD_L, ph / 2);
      g.lineTo(W, ph / 2);
      g.stroke();
      g.globalAlpha = 1;
    }

    // fading tail, then the dot
    g.fillStyle = colors.accent;
    tail.current.forEach((p, i) => {
      const { px, py } = at(p.hz, p.x);
      g.globalAlpha = ((i + 1) / TAIL_LEN) * 0.35;
      g.beginPath();
      g.arc(px, py, 5, 0, Math.PI * 2);
      g.fill();
    });
    if (x !== null && (hz !== null || xOnly)) {
      const { px, py } = at(hz ?? rng[0], x);
      const ok = inGoal(hz, x, goal) && !overCap(hz, goal);
      g.globalAlpha = ok ? 1 : 0.4;
      g.beginPath();
      g.arc(px, py, 9, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }, [hz, x, range, goal, xOnly, reducedMotion, colors]);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      role="img"
      aria-label={`Live voice map: ${label || describe(null, null, xOnly)}`}
      style={{ width: "100%", maxWidth: W, height: "auto", aspectRatio: `${W} / ${H}`, background: "var(--card)", borderRadius: 12 }}
    />
  );
}
