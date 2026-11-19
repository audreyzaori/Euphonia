import { useEffect, useState } from "react";
import { drillGoal } from "../lessons/drillGoals";
import { LESSONS, loadDone, saveDone, type Lesson } from "../lessons/lessons";
import { shouldRest } from "../lib/restTimer";
import { LiveScreen } from "./LiveScreen";

const LEVELS = ["Foundations", "Intermediate", "Advanced", "Mastery"];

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
      <button onClick={() => (startedAt === null ? setStartedAt(Date.now() - elapsed) : setStartedAt(null))}>
        {startedAt === null ? "Start" : "Stop"}
      </button>
      <span className="lesson-clock" role="timer" aria-label="practice time">
        {clock}
      </span>
      {shouldRest(elapsed) && <p className="cap">Time for a break: sip some water and rest your voice.</p>}
    </div>
  );
}

function LessonCard(props: {
  lesson: Lesson;
  open: boolean;
  done: boolean;
  onToggleOpen: () => void;
  onToggleDone: () => void;
}) {
  const { lesson: l, open, done, onToggleOpen, onToggleDone } = props;
  const drill = l.drill ? drillGoal(l.drill) : null;
  return (
    <div className="lesson-card">
      <div className="lesson-head">
        <input type="checkbox" checked={done} onChange={onToggleDone} aria-label={`Mark "${l.title}" as done`} />
        <button
          className="lesson-toggle"
          aria-expanded={open}
          aria-controls={`lesson-${l.id}`}
          onClick={onToggleOpen}
        >
          {l.title} <span className="cap">· {l.difficulty}</span>
        </button>
      </div>
      {open && (
        <div id={`lesson-${l.id}`} className="lesson-body">
          <h4>Hear it</h4>
          <p>{l.summary}</p>
          <ul>
            {l.links.map((k) => (
              <li key={k.url}>
                <a href={k.url} target="_blank" rel="noreferrer">
                  {k.label}
                </a>
              </li>
            ))}
          </ul>
          <h4>Try it</h4>
          {drill ? (
            <LiveScreen goal={drill.goal} xOnly={drill.xOnly} />
          ) : (
            <p className="cap">This one is for self-study: the app can't measure it, so go by ear and by feel.</p>
          )}
          <h4>Use it</h4>
          <p>{l.routine}</p>
          <PracticeTimer />
          {l.safety && <p className="cap">{l.safety}</p>}
        </div>
      )}
    </div>
  );
}

export function LessonsView({ openId }: { openId?: number }) {
  const [done, setDone] = useState<Set<number>>(loadDone);
  const [open, setOpen] = useState<number | null>(openId ?? null);

  function toggleDone(id: number) {
    const next = new Set(done);
    if (!next.delete(id)) next.add(id);
    setDone(next);
    saveDone(next);
  }

  return (
    <div className="lessons">
      {LEVELS.map((name, i) => (
        <section key={name}>
          <h2 className="section-title">
            Level {i + 1} · {name}
          </h2>
          {LESSONS.filter((l) => l.level === i + 1).map((l) => (
            <LessonCard
              key={l.id}
              lesson={l}
              open={open === l.id}
              done={done.has(l.id)}
              onToggleOpen={() => setOpen(open === l.id ? null : l.id)}
              onToggleDone={() => toggleDone(l.id)}
            />
          ))}
        </section>
      ))}
    </div>
  );
}
