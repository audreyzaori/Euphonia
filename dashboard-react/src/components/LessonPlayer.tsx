import { useEffect, useRef, useState } from "react";
import { drillGoal, drillSteps } from "../lessons/drillGoals";
import type { DrillState } from "../lessons/drillRunner";
import type { Lesson } from "../lessons/lessons";
import { buildSteps, type StepKind } from "../lessons/lessonSteps";
import { PracticeTimer } from "./PracticeTimer";
import { TractDiagram } from "./TractDiagram";
import { LiveScreen } from "./LiveScreen";
import { t } from "../i18n";

const FEELS = [t("Easy and relaxed"), t("Neutral"), t("A bit tight - rest")];
const HEADING: Record<StepKind, string> = {
  explain: t("Explain"),
  listen: t("Listen"),
  try: t("Try it"),
  reflect: t("Reflect"),
  summary: t("Summary"),
};

export function LessonPlayer(props: { lesson: Lesson; done: boolean; onToggleDone: (id: number) => void; onExit: () => void; busy?: boolean }) {
  const { lesson, done, onToggleDone, onExit, busy } = props;
  const steps = buildSteps(lesson);
  const [step, setStep] = useState(0);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [feel, setFeel] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [drillState, setDrillState] = useState<DrillState | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const stay = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (confirmLeave) stay.current?.focus(); }, [confirmLeave]);
  const drill = lesson.drill ? drillGoal(lesson.drill) : null;
  const guided = lesson.drill ? drillSteps(lesson.drill) : null;
  const kind = steps[step].kind;
  const last = step === steps.length - 1;

  useEffect(() => {
    if (first.current) first.current = false;
    else heading.current?.focus();
  }, [step]);

  const go = (n: number) => setStep(Math.max(0, Math.min(steps.length - 1, n)));
  const close = () => (busy ? setConfirmLeave(true) : onExit());

  return (
    <section className="lplayer" aria-label={lesson.title}>
      <div className="lplayer-bar">
        <progress
          className="lplayer-progress"
          value={step + 1}
          max={steps.length}
          aria-label={t("Lesson progress")}
          aria-valuetext={t("Step {n} of {total}", { n: step + 1, total: steps.length })}
        />
        <button type="button" className="lesson-btn" onClick={close} aria-label={t("Close lesson")}>
          ×
        </button>
      </div>
      {confirmLeave && (
        <div className="lplayer-confirm" role="alertdialog" aria-label={t("Close lesson")}>
          <p>{t("Leave this lesson? A recording in progress keeps running.")}</p>
          <button type="button" className="lesson-btn" onClick={onExit}>{t("Leave")}</button>
          <button type="button" className="lesson-btn" ref={stay} onClick={() => setConfirmLeave(false)}>{t("Stay")}</button>
        </div>
      )}

      <div className="lplayer-step" key={step}>
        <h2 className="lplayer-heading" tabIndex={-1} ref={heading} aria-live="polite">
          {HEADING[kind]}
        </h2>

        {kind === "explain" && (
          <>
            <p>{lesson.summary}</p>
            {lesson.safety && (
              <div className="lesson-safety" role="note">
                <strong>{t("Go gently.")}</strong> {lesson.safety}
              </div>
            )}
            {(lesson.id === 2 || lesson.id === 4) && (
              <details className="why">
                <summary>{t("Why does the sound change?")}</summary>
                <TractDiagram />
              </details>
            )}
          </>
        )}

        {kind === "listen" && (
          <ul>
            {lesson.links.map((k) => (
              <li key={k.url}>
                <a href={k.url} target="_blank" rel="noreferrer">{k.label}</a>
              </li>
            ))}
          </ul>
        )}

        {kind === "try" && drill && (
          <>
            {guided?.steps && (
              <ol className="lesson-steps-list">
                {guided.steps.map((s, idx) => (
                  <li key={idx} className="lesson-step-item">
                    <span className={`lesson-step-num ${idx > 0 ? "outlined" : ""}`}>{idx + 1}</span>
                    <div className="lesson-step-text">{s.instruction}</div>
                  </li>
                ))}
              </ol>
            )}
            <div className="drill-btn-bar">
              <button type="button" className="lesson-btn" onClick={() => setShowMap(!showMap)}>
                {showMap ? t("Hide the map") : t("Show the map")}
              </button>
            </div>
            {showMap && (
              <div className="drill-map-container">
                <LiveScreen goal={drill.goal} xOnly={drill.xOnly} hideIntro steps={guided?.steps} rounds={guided?.rounds} onDrill={setDrillState} />
              </div>
            )}
            <p>{lesson.routine}</p>
            <PracticeTimer />
          </>
        )}

        {kind === "reflect" && (
          <div role="radiogroup" aria-label={t("How did that feel?")} className="lplayer-chips">
            {FEELS.map((f) => (
              <label key={f} className={`lplayer-chip${feel === f ? " is-on" : ""}`}>
                <input type="radio" name="feel" checked={feel === f} onChange={() => setFeel(f)} />
                {f}
              </label>
            ))}
          </div>
        )}

        {kind === "summary" && (
          <>
            <p>{t("What you practiced: {title}", { title: lesson.title })}</p>
            {drillState?.done && drillState.anchorHz !== null && (
              <p>{t("Median pitch: {n} Hz", { n: Math.round(drillState.anchorHz) })}</p>
            )}
            <div className="drill-btn-bar">
              <button type="button" className="lesson-btn" onClick={() => go(0)}>{t("Practice again")}</button>
              <button type="button" className="lesson-btn" onClick={onExit}>{t("Back to path")}</button>
            </div>
            <label className="lesson-done-check">
              <input type="checkbox" checked={done} onChange={() => onToggleDone(lesson.id)} aria-label={t('Mark "{title}" as done', { title: lesson.title })} />
              {t('Mark "{title}" as done', { title: lesson.title })}
            </label>
          </>
        )}
      </div>

      <div className="lplayer-nav">
        <button type="button" className="lesson-btn" onClick={() => go(step - 1)} disabled={step === 0}>{t("Back")}</button>
        {!last && <button type="button" className="lesson-btn" onClick={() => go(step + 1)}>{t("Skip")}</button>}
        <button type="button" className="btn-primary" onClick={() => go(step + 1)} disabled={last}>{t("Next")}</button>
      </div>
    </section>
  );
}
