import { useEffect, useState } from "react";
import { drillGoal, drillSteps } from "../lessons/drillGoals";
import { LESSONS, loadDone, nextLesson, saveDone, type Lesson } from "../lessons/lessons";
import { shouldRest } from "../lib/restTimer";
import { TractDiagram } from "./TractDiagram";
import { LiveScreen } from "./LiveScreen";
import { t } from "../i18n";

const LEVELS = [t("Foundations"), t("Intermediate"), t("Advanced"), t("Mastery")];
const DIFFICULTY = { easy: t("easy"), medium: t("medium"), hard: t("hard") };

function PracticeTimer() {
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

export function LessonsView({ openId }: { openId?: number }) {
  const [done, setDone] = useState<Set<number>>(loadDone);
  const next = done.size < LESSONS.length ? nextLesson(done) : null;
  const [open, setOpen] = useState<number>(() => openId ?? (loadDone().size < LESSONS.length ? nextLesson(loadDone()).id : 1));
  const [level, setLevel] = useState(0); // 0 = all levels
  const [showMap, setShowMap] = useState(false);

  useEffect(() => {
    if (openId !== undefined) {
      setOpen(openId);
    }
  }, [openId]);

  function toggleDone(id: number) {
    const nextSet = new Set(done);
    if (!nextSet.delete(id)) nextSet.add(id);
    setDone(nextSet);
    saveDone(nextSet);
  }

  const activeLesson: Lesson = LESSONS.find((l) => l.id === open) ?? next ?? LESSONS[0];
  const drill = activeLesson.drill ? drillGoal(activeLesson.drill) : null;
  const guided = activeLesson.drill ? drillSteps(activeLesson.drill) : null;

  return (
    <div className="lessons">
      {/* Next Up Hero Card (Artboard specification) */}
      {next && (
        <section className="next-up-hero" aria-labelledby="next-up-title">
          <div className="next-up-hero-main">
            <span className="next-up-tag">
              {t("Next up")} · {t("Level {n}", { n: next.level })} · {next.drill ? t("Live drill") : t("Self-study")}
            </span>
            <h2 id="next-up-title" className="next-up-hero-title">
              {next.title}
            </h2>
            <p className="next-up-hero-desc">{next.summary}</p>
          </div>
          <div className="next-up-hero-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setLevel(0);
                setOpen(next.id);
                setShowMap(true);
              }}
            >
              {t("Start this lesson")}
            </button>
            <div className="lessons-summary" style={{ margin: 0, justifyContent: "center" }}>
              <span>{t("{done} of {total} lessons done", { done: done.size, total: LESSONS.length })}</span>
              <progress value={done.size} max={LESSONS.length} aria-label={t("Lessons progress")} />
            </div>
          </div>
        </section>
      )}

      {/* Two-Pane Layout */}
      <div className="lessons-two-pane">
        {/* Left Column: Lesson Path List */}
        <section className="lessons-path-col" aria-labelledby="path-heading">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
            <h2 id="path-heading" className="section-title" style={{ margin: 0 }}>
              {t("All lessons")}
            </h2>
            <div className="chips" role="group" aria-label={t("Filter by level")} style={{ margin: 0 }}>
              {[0, 1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="chip"
                  aria-pressed={level === n}
                  onClick={() => setLevel(n)}
                >
                  {n === 0 ? t("All") : t("Level {n}", { n })}
                </button>
              ))}
            </div>
          </div>

          {LEVELS.map((name, i) => {
            const lvl = i + 1;
            if (level && level !== lvl) return null;
            const levelLessons = LESSONS.filter((l) => l.level === lvl);
            return (
              <div key={name}>
                <h3 className="level-heading" style={{ margin: "10px 0 6px" }}>
                  {t("Level {n} · {name}", { n: lvl, name })}
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {levelLessons.map((l) => {
                    const isDone = done.has(l.id);
                    const isActive = open === l.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        className={`lesson-item-row${isActive ? " is-active" : ""}${isDone ? " is-done" : ""}`}
                        onClick={() => {
                          setOpen(l.id);
                          setShowMap(false);
                        }}
                        aria-current={isActive ? "true" : undefined}
                      >
                        <span className="lesson-row-icon" aria-hidden="true">
                          {isDone ? (
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--ink-accent)" }}>
                              <circle cx="12" cy="12" r="10" />
                              <path d="M7 12.5l3.2 3.2L17 9" />
                            </svg>
                          ) : isActive ? (
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ color: "var(--accent)" }}>
                              <circle cx="12" cy="12" r="10" />
                              <circle cx="12" cy="12" r="4" fill="var(--accent)" />
                            </svg>
                          ) : (
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: "var(--line-strong, var(--ink-soft))" }}>
                              <circle cx="12" cy="12" r="10" />
                            </svg>
                          )}
                        </span>
                        <span className="lesson-row-name">{l.title}</span>
                        <span className="tag">{l.drill ? t("Live drill") : t("Self-study")}</span>
                        <span className={`badge badge--${l.difficulty}`}>{DIFFICULTY[l.difficulty]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>

        {/* Right Column: Open Lesson Detail Panel */}
        <section className="lessons-detail-col" id="open-lesson-panel" aria-labelledby="open-lesson-heading">
          <div className="detail-header">
            <span className="detail-tag">
              {t("Level {n}", { n: activeLesson.level })} · {DIFFICULTY[activeLesson.difficulty]} · {activeLesson.drill ? t("Live drill") : t("Self-study")}
            </span>
            <h2 id="open-lesson-heading" className="detail-title">
              {activeLesson.title}
            </h2>
          </div>

          {/* Guided Steps (if present) */}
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

          {/* Drill controls */}
          {drill ? (
            <div className="drill-btn-bar">
              <button
                type="button"
                className="lesson-btn"
                onClick={() => setShowMap(!showMap)}
              >
                {showMap ? t("Hide the map") : t("Show the map")}
              </button>
            </div>
          ) : (
            <p className="cap">{t("This one is for self-study: the app can't measure it, so go by ear and by feel.")}</p>
          )}

          {/* Live Drill Map */}
          {showMap && drill && (
            <div className="drill-map-container">
              <LiveScreen
                goal={drill.goal}
                xOnly={drill.xOnly}
                hideIntro
                steps={guided?.steps}
                rounds={guided?.rounds}
              />
            </div>
          )}

          {/* Safety note */}
          {activeLesson.safety && (
            <div className="lesson-safety" role="note">
              <strong>{t("Go gently.")}</strong> {activeLesson.safety}
            </div>
          )}

          {/* Accordion Folds */}
          <details className="lesson-fold" open={!drill}>
            <summary>{t("Hear it")}</summary>
            <p>{activeLesson.summary}</p>
            <ul>
              {activeLesson.links.map((k) => (
                <li key={k.url}>
                  <a href={k.url} target="_blank" rel="noreferrer">
                    {k.label}
                  </a>
                </li>
              ))}
            </ul>
            {(activeLesson.id === 2 || activeLesson.id === 4) && (
              <details className="why">
                <summary>{t("Why does the sound change?")}</summary>
                <TractDiagram />
              </details>
            )}
          </details>

          <details className="lesson-fold">
            <summary>{t("Use it")}</summary>
            <p>{activeLesson.routine}</p>
          </details>

          <details className="lesson-fold">
            <summary>{t("Practice timer")}</summary>
            <PracticeTimer />
          </details>

          {/* Mark as done */}
          <label className="lesson-done-check">
            <input
              type="checkbox"
              checked={done.has(activeLesson.id)}
              onChange={() => toggleDone(activeLesson.id)}
              aria-label={t('Mark "{title}" as done', { title: activeLesson.title })}
            />
            {t('Mark "{title}" as done', { title: activeLesson.title })}
          </label>
        </section>
      </div>
    </div>
  );
}
