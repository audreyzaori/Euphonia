import { useEffect, useId, useRef, useState } from "react";
import { useRecorder } from "../audio/useRecorder";
import { dropoutMessage } from "../audio/partialTake";
import { blobToBase64, type Melody, type SingResult } from "../vg-bridge";
import { useThemeColors } from "../theme/ThemeProvider";
import { FEM, GROW, zoneColor } from "../zones";
import { playTones, type Note } from "../audio/pitchTone";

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

export function Singing({ onRecordingChange }: { onRecordingChange?: (id: string, recording: boolean) => void }) {
  const vc = window.euphonia.vc;
  const colors = useThemeColors();
  const [melodies, setMelodies] = useState<Melody[]>([]);
  const [name, setName] = useState("");
  const [state, setState] = useState<"idle" | "recording" | "scoring">("idle");
  const [result, setResult] = useState<SingResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const rec = useRecorder();
  const stopping = useRef(false);
  const [playing, setPlaying] = useState(false);
  const player = useRef<{ stop: () => void } | null>(null);
  useEffect(() => () => player.current?.stop(), []);
  const [elapsed, setElapsed] = useState(0); // seconds since the mic actually started

  useEffect(() => {
    vc?.listMelodies()
      .then((m) => {
        setMelodies(m);
        setName((n) => n || m[0]?.name || "");
      })
      .catch(() => setMelodies([]));
  }, [vc]);

  const melody = melodies.find((m) => m.name === name);
  const notes = Array.isArray(melody?.notes) ? melody.notes : [];

  const id = useId();
  useEffect(() => {
    onRecordingChange?.(id, state === "recording");
    return () => onRecordingChange?.(id, false); // also covers unmount mid-recording
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  function hear(tones: Note[]) {
    if (!tones.length) return;
    setPlaying(true);
    const p = playTones(tones);
    player.current = p;
    p.done.finally(() => setPlaying(false));
  }
  function stopHearing() {
    player.current?.stop();
    setPlaying(false);
  }

  useEffect(() => {
    if (state !== "recording") return;
    const t0 = performance.now();
    setElapsed(0);
    const id = setInterval(() => setElapsed((performance.now() - t0) / 1000), 100);
    return () => clearInterval(id);
  }, [state]);

  // Headset dropped mid-take: finish through the normal stop path.
  useEffect(() => {
    if (rec.dropout && state === "recording") stop();
  }, [rec.dropout]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!vc) return <p className="cap">Singing practice is in the desktop app only for now.</p>;

  async function start() {
    stopping.current = false;
    stopHearing(); // never record our own reference tone
    setMessage(null);
    setResult(null);
    try {
      await rec.start();
      setState("recording");
    } catch (e) {
      setMessage(`Couldn't open the microphone: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function stop() {
    if (stopping.current) return; // dropout effect and Stop click can race
    stopping.current = true;
    const blob = await rec.stop();
    if (!blob) {
      setState("idle");
      return;
    }
    setState("scoring");
    try {
      const token = await vc!.setTake(await blobToBase64(blob), blob.type);
      setResult((await vc!.run(["sing", "--melody", name], token)) as SingResult);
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
        <button
          className="settings-btn"
          disabled={!notes.length || state !== "idle"}
          onClick={() => (playing ? stopHearing() : hear([{ start_s: 0, dur_s: 1.5, midi: notes[0].midi }]))}
        >
          {playing ? "Stop" : "Hear starting note"}
        </button>
        <button
          className="settings-btn"
          disabled={!notes.length || state !== "idle"}
          onClick={() => (playing ? stopHearing() : hear(notes))}
        >
          {playing ? "Stop" : "Hear melody"}
        </button>
        {state === "recording" ? (
          <button className="settings-btn" onClick={stop}>Stop</button>
        ) : (
          <button className="settings-btn" disabled={!melody || state === "scoring" || playing} onClick={start}>
            {state === "scoring" ? "Listening…" : "Record"}
          </button>
        )}
      </div>
      {melodies.length === 0 && <p className="cap">No melodies found.</p>}
      {notes.length > 0 && (
        <p style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.5, letterSpacing: 1 }}>
          {notes.map((n, i) => {
            const now = state === "recording" && elapsed >= n.start_s && elapsed < n.start_s + n.dur_s;
            return (
              <span
                key={i}
                style={{
                  marginRight: 14,
                  padding: "0 6px",
                  borderRadius: 8,
                  background: now ? zoneColor(FEM, colors) : "transparent",
                }}
              >
                {noteName(n.midi)}
              </span>
            );
          })}
        </p>
      )}
      {rec.dropout && <p className="cap">{dropoutMessage(rec.dropout)}</p>}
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
