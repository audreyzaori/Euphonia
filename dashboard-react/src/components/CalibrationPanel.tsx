import { useEffect, useRef, useState } from "react";
import { LEVEL_GATE_DB, medianOf, saveCalibration, validEdges, type Calibration } from "../live/calibration";
import type { LivePitch } from "../live/livePitch";

type Step = "dist" | "dark" | "bright";
const SECONDS = 5;

const PROMPT: Record<Step, string> = {
  dist: "Speak normally, as you would in a chat.",
  dark: "Say a steady, dark \"ahh\" (deep and warm). Don't whisper.",
  bright: "Now say a steady, bright \"ahh\" (light and forward). Don't whisper.",
};

export function CalibrationPanel(props: {
  live: LivePitch;
  listening: boolean;
  calibration: Calibration;
  onChange: (c: Calibration) => void;
}) {
  const { live, listening, calibration, onChange } = props;
  const [step, setStep] = useState<Step | null>(null);
  const [left, setLeft] = useState(SECONDS);
  const [note, setNote] = useState("");
  const samples = useRef<number[]>([]);
  const darkMedian = useRef<number | null>(null);

  const begin = (s: Step) => {
    samples.current = [];
    setNote("");
    setLeft(SECONDS);
    setStep(s);
  };

  const commit = (c: Calibration) => {
    saveCalibration(c);
    onChange(c);
  };

  // Countdown; the interval is cleared on step change and unmount.
  useEffect(() => {
    if (!step) return;
    const id = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(id);
  }, [step]);

  // Stop capturing if the mic goes away mid-capture.
  useEffect(() => {
    if (!listening && step) {
      setStep(null);
      setNote("Microphone stopped, try again.");
    }
  }, [listening, step]);

  // Collect one sample per live update. Resonance only counts when a pitch was detected (voiced scale).
  useEffect(() => {
    if (step === "dist") {
      if (live.levelDb >= LEVEL_GATE_DB) samples.current.push(live.levelDb);
    } else if (step && live.resonanceVoiced && live.resonanceRaw !== null) {
      samples.current.push(live.resonanceRaw);
    }
  }, [live, step]);

  // Finish the step when the countdown ends.
  useEffect(() => {
    if (!step || left > 0) return;
    const med = medianOf(samples.current);
    if (med === null) {
      setStep(null);
      setNote("Didn't hear anything, try again.");
      return;
    }
    if (step === "dist") {
      commit({ ...calibration, refLevelDb: med });
      setStep(null);
    } else if (step === "dark") {
      darkMedian.current = med;
      begin("bright");
    } else {
      const dark = darkMedian.current ?? med;
      if (validEdges(dark, med)) commit({ ...calibration, edges: { dark, bright: med } });
      else setNote("Dark and bright sounded too similar. Try a bigger difference: a darker, deeper vowel, then a brighter one.");
      setStep(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, step]);

  const saved = [
    calibration.refLevelDb !== null && "mic distance",
    calibration.edges && "your dark and bright",
  ].filter(Boolean);
  const status = saved.length ? `Saved: ${saved.join(", ")}.` : "Uncalibrated.";
  const busy = step !== null;
  const off = !listening || busy;

  return (
    <div className="picker">
      <h3>Calibration</h3>
      <p className="cap">
        <b>1. Set your mic distance.</b> Stay where you'll normally sit.
      </p>
      <button type="button" disabled={off} onClick={() => begin("dist")}>
        Set mic distance
      </button>
      <p className="cap">
        <b>2. Set your dark and bright.</b> You'll say a steady vowel (like "ahh") twice, dark then bright.
      </p>
      <button type="button" disabled={off} onClick={() => begin("dark")}>
        Set dark and bright
      </button>{" "}
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          darkMedian.current = null;
          setNote("");
          commit({ refLevelDb: null, edges: null });
        }}
      >
        Reset
      </button>
      {!listening && <p className="cap">Start listening first, then calibrate.</p>}
      <p className="cap" aria-live="polite">
        {step ? `${PROMPT[step]} ${Math.max(left, 0)}s` : note || status}
      </p>
      {step && <p className="cap">{step === "dist" ? "" : `Part ${step === "dark" ? 1 : 2} of 2`}</p>}
      {!step && note && <p className="cap">{status}</p>}
    </div>
  );
}
