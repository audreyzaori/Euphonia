import { useEffect, useState } from "react";
import { useRecorder } from "../audio/useRecorder";
import { blobToBase64 } from "../vg-bridge";

export function RecordButton({
  onRecorded,
  onRecordingChange,
}: {
  onRecorded: () => void;
  onRecordingChange?: (recording: boolean) => void;
}) {
  const [state, setState] = useState<"idle" | "recording" | "saving" | "error">("idle");
  const [label, setLabel] = useState("");
  const rec = useRecorder();
  useEffect(() => onRecordingChange?.(state === "recording"), [state]); // eslint-disable-line react-hooks/exhaustive-deps

  async function start() {
    try {
      await rec.start();
      setState("recording");
    } catch (e) {
      console.error(e);
      setState("error");
    }
  }

  async function stop() {
    const blob = await rec.stop();
    if (!blob) return;
    setState("saving");
    try {
      const audioBase64 = await blobToBase64(blob);
      await window.euphonia.createRecording({
        audioBase64,
        mimeType: blob.type,
        label: label.trim() || "untitled take",
      });
      setLabel("");
      setState("idle");
      onRecorded();
    } catch (e) {
      console.error(e);
      setState("error");
    }
  }

  return (
    <div className="record-panel">
      {state === "idle" && (
        <>
          <input
            type="text"
            placeholder="what are you trying this take? ✨"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <button onClick={start}>🎙️ record</button>
        </>
      )}
      {state === "recording" && (
        <button className="is-recording" onClick={stop}>⏹️ stop &amp; analyze</button>
      )}
      {state === "saving" && <span className="saving">analyzing… 💗</span>}
      {state === "error" && (
        <>
          <span className="rec-error">couldn't save that take 🌧️ — try again</span>
          <button className="retry" onClick={() => setState("idle")}>try again</button>
        </>
      )}
    </div>
  );
}
