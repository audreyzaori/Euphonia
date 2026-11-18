import { useEffect, useRef, useState } from "react";
import {
  clipBand,
  hzToCents,
  logFraction,
  pushSample,
  RANGE_HZ,
  useLivePitch,
  type LiveRange,
} from "../live/livePitch";
import { useThemeColors } from "../theme/ThemeProvider";
import { PITCH_ZONES, zoneColor } from "../zones";
import type { ReferenceTarget } from "../vg-bridge";

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const TRACE_LEN = 200; // ~10 s at 20 updates per second
const REDUCED_REDRAW_MS = 500; // reduced motion: trace refreshes about twice a second
const RANGE_KEY = "vc:liveRange";
const BRIGHT_MAX_HZ = 4000;

function nearestNote(hz: number) {
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  const cents = Math.round(hzToCents(hz, 440 * 2 ** ((midi - 69) / 12)));
  return { name: `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`, cents };
}

const centsLabel = (c: number) => (c === 0 ? "in tune" : `${Math.abs(c)} cents ${c > 0 ? "sharp" : "flat"}`);

function savedDevice(): string | undefined {
  try {
    return localStorage.getItem("vc:inputDevice") || undefined;
  } catch {
    return undefined;
  }
}

function savedRange(): LiveRange {
  try {
    return localStorage.getItem(RANGE_KEY) === "singing" ? "singing" : "speech";
  } catch {
    return "speech";
  }
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

export function LiveView() {
  const colors = useThemeColors();
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [targets, setTargets] = useState<ReferenceTarget[]>([]);
  const [targetId, setTargetId] = useState("");
  const [announce, setAnnounce] = useState("");
  const [range, setRange] = useState<LiveRange>(savedRange);
  const [tick, setTick] = useState(0); // bumps when the trace should redraw
  const reduced = useReducedMotion();
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const lastDraw = useRef(0);
  const { hz, centroidHz, error } = useLivePitch(stream, (f) => {
    pushSample(trace.current, f);
    const now = performance.now();
    if (!reducedRef.current || now - lastDraw.current >= REDUCED_REDRAW_MS) {
      lastDraw.current = now;
      setTick((t) => t + 1);
    }
  });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trace = useRef(new Float32Array(TRACE_LEN).fill(NaN));
  const latestHz = useRef<number | null>(null);

  useEffect(() => {
    window.euphonia?.vc?.listTargets().then(setTargets).catch(() => setTargets([]));
  }, []);

  // release the mic when the view goes away
  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);

  async function start() {
    setMessage(null);
    try {
      // browser processing would distort pitch and brightness
      setStream(
        await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            deviceId: savedDevice(),
          },
        }),
      );
    } catch (e) {
      const denied = e instanceof DOMException && e.name === "NotAllowedError";
      const none = e instanceof DOMException && e.name === "NotFoundError";
      setMessage(
        denied
          ? "Microphone permission was denied. Allow it in your browser or system settings to listen live."
          : none
            ? "No microphone was found."
            : `Couldn't open the microphone: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  function stop() {
    setStream(null);
    trace.current.fill(NaN);
    latestHz.current = null;
    setTick((t) => t + 1);
  }

  const target = targets.find((t) => t.id === targetId);
  const note = hz === null ? null : nearestNote(hz);

  useEffect(() => {
    latestHz.current = hz;
  }, [hz]);

  // draw from the ring buffer (one sample is pushed per hook tick, in the callback above)
  useEffect(() => {
    const canvas = canvasRef.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const { width: w, height: h } = canvas;
    const [lo, hi] = RANGE_HZ[range];
    const y = (f: number) => h - Math.min(1, Math.max(0, logFraction(f, lo, hi))) * h;
    const band = (from: number, to: number, color: string) => {
      const c = clipBand(from, to, lo, hi);
      if (!c) return;
      g.fillStyle = color;
      g.fillRect(0, y(c[1]), w, y(c[0]) - y(c[1]));
    };
    g.clearRect(0, 0, w, h);
    g.globalAlpha = 0.3;
    if (target) {
      band(target.f0_p10, target.f0_p90, colors.zoneNeutral);
    } else {
      for (const z of PITCH_ZONES) {
        band(z.from, z.to, zoneColor(z.color, colors));
      }
    }
    g.globalAlpha = 1;
    g.strokeStyle = colors.accent;
    g.lineWidth = 3;
    g.lineCap = "round";
    g.beginPath();
    let pen = false;
    trace.current.forEach((f, i) => {
      if (Number.isNaN(f)) {
        pen = false;
        return;
      }
      const x = (i / (TRACE_LEN - 1)) * w;
      if (pen) g.lineTo(x, y(f));
      else g.moveTo(x, y(f));
      pen = true;
    });
    g.stroke();
  }, [tick, range, target, colors]);

  // screen-reader text changes at most once per second, not at 20 Hz
  useEffect(() => {
    if (!stream) {
      setAnnounce("");
      return;
    }
    const id = setInterval(() => {
      const f = latestHz.current;
      setAnnounce(f === null ? "No voice detected" : nearestNote(f).name);
    }, 1000);
    return () => clearInterval(id);
  }, [stream]);

  return (
    <>
      <p className="cap">
        Listen live while you speak or sing. Nothing is recorded or saved here. The shaded band is a
        compass for your ear, not a verdict.
      </p>
      <div className="picker">
        {stream ? (
          <button onClick={stop}>Stop</button>
        ) : (
          <button onClick={start}>Start listening</button>
        )}
        <label className="picker-label" htmlFor="live-target">
          band:
        </label>
        <select id="live-target" value={targetId} onChange={(e) => setTargetId(e.target.value)}>
          <option value="">usual pitch zones</option>
          {targets.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label} ({Math.round(t.f0_p10)}–{Math.round(t.f0_p90)} Hz)
            </option>
          ))}
        </select>
        <label className="picker-label" htmlFor="live-range">
          range:
        </label>
        <select
          id="live-range"
          value={range}
          onChange={(e) => {
            const r = e.target.value as LiveRange;
            setRange(r);
            try {
              localStorage.setItem(RANGE_KEY, r);
            } catch {
              /* preference just won't persist */
            }
          }}
        >
          <option value="speech">Speech (80-400 Hz)</option>
          <option value="singing">Singing (100-1100 Hz)</option>
        </select>
      </div>
      {(message || error) && <p className="cap">{message ?? error}</p>}
      <p style={{ fontSize: 32, fontWeight: 600, margin: "8px 0" }}>
        {!stream
          ? "—"
          : hz === null || note === null
            ? "no voice detected"
            : `${note.name} · ${Math.round(hz)} Hz`}
        {note && <span className="cap"> {centsLabel(note.cents)}</span>}
      </p>
      <canvas
        ref={canvasRef}
        width={600}
        height={160}
        role="img"
        aria-label="Pitch over the last ten seconds"
        style={{ width: "100%", maxWidth: 600, height: 160, background: "var(--card)", borderRadius: 12 }}
      />
      <div style={{ maxWidth: 600, margin: "12px 0" }}>
        <div className="cap">Brightness: approximate — check after the take</div>
        <div
          role="meter"
          aria-label="Approximate brightness"
          aria-valuemin={0}
          aria-valuemax={BRIGHT_MAX_HZ}
          aria-valuenow={Math.round(centroidHz ?? 0)}
          style={{ height: 12, borderRadius: 6, background: "var(--line)", overflow: "hidden" }}
        >
          <div
            style={{
              height: "100%",
              width: `${Math.min(100, ((centroidHz ?? 0) / BRIGHT_MAX_HZ) * 100)}%`,
              background: "var(--accent)",
            }}
          />
        </div>
        <div className="cap">It shifts with pitch and loudness, so it is only a rough cue.</div>
      </div>
      <div aria-live="polite" className="sr-only" style={{ position: "absolute", left: -9999 }}>
        {announce}
      </div>
    </>
  );
}
