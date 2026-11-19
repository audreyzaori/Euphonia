import { useEffect, useRef, useState } from "react";
import { distanceCue, GOOD_WINDOW_DB, normalizeX, saveCalibration, type Calibration } from "../live/calibration";
import {
  captureStep, loadDismissed, newCapture, nextStep, prevStep, progress, resultFromCaptures, saveDismissed,
  type CalStep, type Capture, type Reading, type WizardResult,
} from "../live/calibrationFlow";
import { DEFAULT_EDGES } from "../live/resonance";
import { t } from "../i18n";
import "./CalibrationWizard.css";

const TICK_MS = 50;
const METER_MIN = -70; // dB shown at the left end of the level meter
const pct = (v: number) => `${Math.round(Math.min(1, Math.max(0, v)) * 100)}%`;
const levelPos = (db: number) => (db - METER_MIN) / -METER_MIN;
const CUE = { close: () => t("a bit close"), good: () => t("good distance"), far: () => t("a bit far") } as const;
const kindOf = (s: CalStep): Capture["kind"] => (s === "distance" ? "distance" : "brightness");

export function CalibrationWizard(props: {
  reading: Reading;
  listening: boolean;
  simulating: boolean;
  calibration: Calibration;
  onChange: (c: Calibration) => void;
  onNeedMic: () => void;
  onClose: () => void;
}) {
  const { reading, listening, simulating, calibration, onChange, onNeedMic, onClose } = props;
  const active = listening || simulating;
  const [step, setStep] = useState<CalStep>("distance");
  const [cap, setCap] = useState(() => newCapture("distance"));
  const [result, setResult] = useState<WizardResult | null>(null);
  const [note, setNote] = useState("");
  const data = useRef<{ levels: number[]; dark: number[]; bright: number[] }>({ levels: [], dark: [], bright: [] });
  const readingRef = useRef(reading);
  readingRef.current = reading;
  const calRef = useRef(calibration);
  calRef.current = calibration;

  const go = (s: CalStep) => {
    setStep(s);
    setCap(newCapture(kindOf(s)));
    setNote("");
  };
  const commit = (c: Calibration) => {
    saveCalibration(c);
    onChange(c);
  };
  const skip = () => {
    if (calibration.refLevelDb === null && calibration.edges === null && !loadDismissed()) saveDismissed();
    onClose();
  };

  // Capture clock; stops with the mic, the result step and unmount.
  useEffect(() => {
    if (!active || step === "result") return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      setCap((c) => captureStep(c, readingRef.current, dt));
    }, TICK_MS);
    return () => clearInterval(id);
  }, [active, step]);

  // The microphone went away mid-capture: drop the partial run, no stuck state.
  useEffect(() => {
    if (!active) {
      setCap(newCapture(kindOf(step)));
      setNote(t("The microphone stopped. Start it again to continue this step."));
    } else {
      setNote("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // A capture finished: keep its values and move on.
  useEffect(() => {
    if (!cap.done || step === "result") return;
    if (step === "distance") {
      data.current.levels = cap.values;
      const ref = resultFromCaptures({ levels: cap.values, darkRaws: [], brightRaws: [] }).refLevelDb;
      commit({ ...calRef.current, refLevelDb: ref });
    } else if (step === "dark") {
      data.current.dark = cap.values;
    } else {
      data.current.bright = cap.values;
      const r = resultFromCaptures({ levels: data.current.levels, darkRaws: data.current.dark, brightRaws: data.current.bright });
      setResult(r);
      if (r.edges) commit({ refLevelDb: r.refLevelDb ?? calRef.current.refLevelDb, edges: r.edges });
    }
    go(nextStep(step));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cap.done]);

  const num = step === "distance" ? 1 : step === "dark" ? 2 : 3;
  const frac = progress(cap);
  const hearing = cap.silentMs === 0 && cap.voicedMs > 0;
  const cue = calibration.refLevelDb !== null && reading.voiced ? distanceCue(reading.levelDb, calibration.refLevelDb) : "unset";
  const markerX = reading.raw !== null && reading.voiced ? normalizeX(reading.raw, DEFAULT_EDGES) : null;

  let body;
  if (!active) {
    body = (
      <>
        <p className="calwiz-instr">{t("Start the microphone first")}</p>
        {note && <p className="cap">{note}</p>}
        <div className="picker calwiz-actions">
          <button type="button" className="calwiz-main" onClick={onNeedMic}>{t("Start listening")}</button>
          <button type="button" onClick={skip}>{t("Not now")}</button>
        </div>
      </>
    );
  } else if (step === "result" && result) {
    const e = result.edges;
    body = (
      <>
        <p className="calwiz-instr">
          {e ? t("All set. Your dark and bright are saved.") : result.problem === "too-close" ? t("Dark and bright sounded too alike") : t("We didn't hear enough")}
        </p>
        {e ? (
          <div className="calwiz-result" role="img" aria-label={t("Your dark and bright markers")}>
            <span className="calwiz-mark calwiz-mark-dark" style={{ left: "10%" }} />
            <span className="calwiz-mark calwiz-mark-bright" style={{ left: "90%" }} />
            <span className="calwiz-tag" style={{ left: "10%" }}>{t("dark")}</span>
            <span className="calwiz-tag" style={{ left: "90%" }}>{t("bright")}</span>
          </div>
        ) : (
          <p className="cap">
            {result.problem === "too-close"
              ? t("Try a bigger difference: for dark, yawn a little and round your lips; for bright, smile and bring the tongue forward. Keep the same note both times. Your mic distance is kept.")
              : t("Speak a little louder or closer, and keep the sound going for the full 3 seconds.")}
          </p>
        )}
        <div className="picker calwiz-actions">
          {e ? (
            <>
              <button type="button" className="calwiz-main" onClick={onClose}>{t("Done")}</button>
              <button type="button" onClick={() => go("distance")}>{t("Redo")}</button>
            </>
          ) : (
            <>
              <button type="button" className="calwiz-main" onClick={() => go("dark")}>{t("Redo dark and bright")}</button>
              <button type="button" onClick={skip}>{t("Not now")}</button>
            </>
          )}
        </div>
      </>
    );
  } else {
    const instr =
      step === "distance"
        ? t("Say something in your normal voice")
        : step === "dark"
          ? t("Hold one comfortable note and say a dark ooo")
          : t("Keep the same note and say a bright eee");
    const how =
      step === "distance"
        ? t("Stay where you will normally sit. Keep going for 3 seconds.")
        : step === "dark"
          ? t("Yawn a little, let the larynx drop, round your lips.")
          : t("Smile slightly, tongue forward, larynx gently up.");
    const ref = calibration.refLevelDb;
    body = (
      <>
        <p className="calwiz-instr">{instr}</p>
        <p className="cap">{how}</p>
        <div className="calwiz-row">
          <span className="cap">{step === "distance" ? t("Level") : t("Voice heard")}</span>
          <div
            className="calwiz-bar"
            role="progressbar"
            aria-label={t("Capture progress")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(frac * 100)}
          >
            <i style={{ width: pct(frac) }} />
          </div>
          <span className="cap calwiz-pct">{hearing ? t("Listening") : t("Waiting for voice")}</span>
        </div>
        {step === "distance" ? (
          <div className="calwiz-row">
            <span className="cap">{t("Mic level")}</span>
            <div className="calwiz-meter" aria-hidden="true">
              {ref !== null && (
                <span
                  className="calwiz-window"
                  style={{ left: pct(levelPos(ref - GOOD_WINDOW_DB)), width: pct(levelPos(ref + GOOD_WINDOW_DB) - levelPos(ref - GOOD_WINDOW_DB)) }}
                />
              )}
              <span className="calwiz-level" style={{ width: pct(levelPos(reading.levelDb)) }} />
            </div>
            <span className="cap calwiz-pct" />
          </div>
        ) : (
          <div className="calwiz-row">
            <span className="cap">{t("Brightness")}</span>
            <div className="calwiz-meter" aria-hidden="true">
              {markerX !== null && <span className="calwiz-dot" style={{ left: pct(markerX) }} />}
            </div>
            <span className="cap calwiz-pct">{t("dark")} / {t("bright")}</span>
          </div>
        )}
        {cue !== "unset" && step !== "distance" && <p className="cap">{t("Mic distance: {cue}", { cue: CUE[cue]() })}</p>}
        <div className="picker calwiz-actions">
          {step !== "distance" && (
            <button type="button" onClick={() => go(prevStep(step))}>{t("Back")}</button>
          )}
          <button type="button" onClick={skip}>{step === "distance" ? t("Not now") : t("Skip")}</button>
        </div>
      </>
    );
  }

  return (
    <section className="calwiz" aria-label={t("Calibration")}>
      <p className="calwiz-meta" aria-live="polite">
        {step === "result" ? t("Calibration result") : t("Step {n} of 3", { n: num })}
      </p>
      {body}
    </section>
  );
}
