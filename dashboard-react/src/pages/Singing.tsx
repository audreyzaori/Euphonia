import { useEffect, useRef, useState } from "react";
import { blobToBase64, type Melody, type SingResult } from "../vg-bridge";
import { useThemeColors } from "../theme/ThemeProvider";
import { FEM, GROW, zoneColor } from "../zones";

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const noteName = (midi: number) => {
  const m = Math.round(midi);
  return `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
};

function errorLabel(cents: number | null): string {
  if (cents === null) return "no voice heard";
  const c = Math.round(cents);
  return Math.abs(c) < 1 ? "right on" : `${Math.abs(c)} cents ${c > 0 ? "sharp" : "flat"}`;
}

export function Singing() {
  const vc = window.euphonia.vc;
  const colors = useThemeColors();
  const [melodies, setMelodies] = useState<Melody[]>([]);
  const [name, setName] = useState("");
  const [state, setState] = useState<"idle" | "recording" | "scoring">("idle");
  const [result, setResult] = useState<SingResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    vc?.listMelodies()
      .then((m) => {
        setMelodies(m);
        setName((n) => n || m[0]?.name || "");
      })
      .catch(() => setMelodies([]));
  }, [vc]);

  if (!vc) return <p className="cap">Singing practice is in the desktop app only for now.</p>;

  const melody = melodies.find((m) => m.name === name);

  async function start() {
    setMessage(null);
    setResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => chunksRef.current.push(e.data);
      recorder.start();
      recorderRef.current = recorder;
      setState("recording");
    } catch (e) {
      setMessage(`Couldn't open the microphone: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function stop() {
    const recorder = recorderRef.current;
    if (!recorder) return;
    const blob: Blob = await new Promise((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunksRef.current, { type: recorder.mimeType }));
      recorder.stop();
      recorder.stream.getTracks().forEach((t) => t.stop());
    });
    setState("scoring");
    try {
      await vc!.setTake(await blobToBase64(blob), blob.type);
      setResult((await vc!.run(["sing", "--melody", name])) as SingResult);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setState("idle");
    }
  }

  return (
    <>
      <p className="cap">
        Pick a melody, press record, and sing each note for its second. The numbers are a compass for
        your ear, not a verdict. Within 50 cents counts as landing it.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0 16px" }}>
        <select
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setResult(null);
          }}
          disabled={state !== "idle"}
          aria-label="Melody"
        >
          {melodies.map((m) => (
            <option key={m.name} value={m.name}>
              {m.name}
            </option>
          ))}
        </select>
        {state === "recording" ? (
          <button className="settings-btn" onClick={stop}>Stop</button>
        ) : (
          <button className="settings-btn" disabled={!melody || state === "scoring"} onClick={start}>
            {state === "scoring" ? "Listening…" : "Record"}
          </button>
        )}
      </div>
      {melodies.length === 0 && <p className="cap">No melodies found.</p>}
      {melody && (
        <p style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.5, letterSpacing: 1 }}>
          {melody.notes.map((n) => noteName(n.midi)).join("  ")}
        </p>
      )}
      {message && <p className="cap">Couldn't score that take: {message}</p>}
      {result && (
        <>
          {result.range && (
            <p>
              Your range this take: <b>{noteName(result.range.low_midi)}</b> to{" "}
              <b>{noteName(result.range.high_midi)}</b>
            </p>
          )}
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 6 }}>
            {result.notes.map((n, i) => (
              <li key={i} style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
                <b style={{ fontSize: 20, width: 56 }}>{noteName(n.midi)}</b>
                <span
                  style={{
                    background: zoneColor(n.hit ? FEM : GROW, colors),
                    borderRadius: 8,
                    padding: "2px 10px",
                  }}
                >
                  {n.hit ? "landed" : "room to grow"}
                </span>
                <span className="cap">{errorLabel(n.median_cents_error)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
