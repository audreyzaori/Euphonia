import { useEffect, useState } from "react";
import { drillGoal, drillSteps } from "../lessons/drillGoals";
import { LESSONS, loadDone, nextLesson, saveDone, type Lesson } from "../lessons/lessons";
import { PracticeTimer } from "./PracticeTimer";
import { LessonPlayer } from "./LessonPlayer";
import { TractDiagram } from "./TractDiagram";
import { LiveScreen } from "./LiveScreen";
import { LessonPath } from "./LessonPath";
import { t } from "../i18n";

const DIFFICULTY = { easy: t("easy"), medium: t("medium"), hard: t("hard") };

export function LessonsView({ openId, busy }: { openId?: number; busy?: boolean }) {
  const [done, setDone] = useState<Set<number>>(loadDone);
  const next = done.size < LESSONS.length ? nextLesson(done) : null;
  const [open, setOpen] = useState<number>(() => openId ?? (loadDone().size < LESSONS.length ? nextLesson(loadDone()).id : 1));
  const [showMap, setShowMap] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [showDetail, setShowDetail] = useState(true);

  useEffect(() => {
    if (openId !== undefined) {
      setOpen(openId);
      setShowDetail(true);
    }
  }, [openId]);

  function toggleDone(id: number) {
    const nextSet = new Set(done);
    if (!nextSet.delete(id)) nextSet.add(id);
    setDone(nextSet);
    saveDone(nextSet);
  }

  const activeLesson: Lesson = LESSONS.find((l) => l.id === open) ?? next ?? LESSONS[0];
  if (playing) {
    return <LessonPlayer key={activeLesson.id} lesson={activeLesson} done={done.has(activeLesson.id)} onToggleDone={toggleDone} onExit={() => setPlaying(false)} busy={busy} />;
  }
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
                setOpen(next.id);
                setShowDetail(true);
                setPlaying(true);
              }}
            >
              {t("Start this lesson")}
            </button>
          </div>
        </section>
      )}

      {/* Two-Pane Layout */}
      <div className="lessons-two-pane">
        {/* Left Column: Lesson Path List */}
        <section className="lessons-path-col" aria-labelledby="path-heading">
          <h2 id="path-heading" className="section-title">
            {t("All lessons")}
          </h2>
          <LessonPath
            done={done}
            openId={open}
            onOpen={(id) => {
              setOpen(id);
              setShowDetail(true);
              setShowMap(false);
            }}
          />
        </section>

        {/* Right Column: Open Lesson Detail Panel */}
        <section className="lessons-detail-col" id="open-lesson-panel" aria-labelledby="open-lesson-heading" hidden={!showDetail}>
          <button type="button" className="lesson-btn lesson-back-btn" onClick={() => setShowDetail(false)}>
            {t("Back to all lessons")}
          </button>
          <div className="detail-header">
            <span className="detail-tag">
              {t("Level {n}", { n: activeLesson.level })} · {DIFFICULTY[activeLesson.difficulty]} · {activeLesson.drill ? t("Live drill") : t("Self-study")}
            </span>
            <h2 id="open-lesson-heading" className="detail-title">
              {activeLesson.title}
            </h2>
          </div>

          <button type="button" className="btn-primary" onClick={() => setPlaying(true)}>
            {t("Step-by-step")}
          </button>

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
