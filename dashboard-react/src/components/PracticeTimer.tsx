import { useEffect, useState } from "react";
import { shouldRest } from "../lib/restTimer";
import { t } from "../i18n";

export function PracticeTimer() {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setElapsed(Date.now() - startedAt), 500);
    return () => clearInterval(id);
  }, [startedAt]);

  const secs = Math.floor(elapsed / 1000);
  const clock = `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <div className="lesson-timer">
      <button
        type="button"
        className="lesson-btn"
        onClick={() => (startedAt === null ? setStartedAt(Date.now() - elapsed) : setStartedAt(null))}
      >
        {startedAt === null ? t("Start timer") : t("Stop timer")}
      </button>
      <button
        type="button"
        className="lesson-btn"
        onClick={() => {
          setStartedAt(null);
          setElapsed(0);
        }}
      >
        {t("Reset")}
      </button>
      <span className="lesson-clock" role="timer" aria-label={t("practice time")}>
        {clock}
      </span>
      <div aria-live="polite">
        {shouldRest(elapsed) && <p className="cap">{t("Time for a break: sip some water and rest your voice.")}</p>}
      </div>
    </div>
  );
}
