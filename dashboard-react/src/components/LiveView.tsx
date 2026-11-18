import { useEffect, useRef, useState } from "react";
import { hzToCents, useLivePitch } from "../live/livePitch";
import { useThemeColors } from "../theme/ThemeProvider";
import { PITCH_ZONES, zoneColor } from "../zones";
import type { ReferenceTarget } from "../vg-bridge";

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const TRACE_LEN = 200; // ~10 s at 20 updates per second
const LO_HZ = 80;
const HI_HZ = 400;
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

export function LiveView() {
  const colors = useThemeColors();
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [targets, setTargets] = useState<ReferenceTarget[]>([]);
  const [targetId, setTargetId] = useState("");
  const [announce, setAnnounce] = useState("");
  const { hz, centroidHz } = useLivePitch(stream);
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
  }

  const target = targets.find((t) => t.id === targetId);
  const note = hz === null ? null : nearestNote(hz);

  // draw the trace; the ring buffer lives in a ref, not React state
  useEffect(() => {
    latestHz.current = hz;
    if (stream) {
      trace.current.copyWithin(0, 1);
      trace.current[TRACE_LEN - 1] = hz ?? NaN;
    }
    const canvas = canvasRef.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const { width: w, height: h } = canvas;
    const y = (f: number) =>
      h - (Math.log(Math.min(Math.max(f, LO_HZ), HI_HZ) / LO_HZ) / Math.log(HI_HZ / LO_HZ)) * h;
    g.clearRect(0, 0, w, h);
    g.globalAlpha = 0.3;
    if (target) {
      g.fillStyle = colors.zoneNeutral;
      g.fillRect(0, y(target.f0_p90), w, y(target.f0_p10) - y(target.f0_p90));
    } else {
      for (const z of PITCH_ZONES) {
        g.fillStyle = zoneColor(z.color, colors);
        g.fillRect(0, y(z.to), w, y(z.from) - y(z.to));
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
  }, [hz, stream, target, colors]);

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
      </div>
      {message && <p className="cap">{message}</p>}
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
