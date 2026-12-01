import { LESSONS } from "../lessons/lessons";
import { pathState } from "../lessons/pathState";
import { t } from "../i18n";

const LEVELS = [t("Foundations"), t("Intermediate"), t("Advanced"), t("Mastery")];

export function LessonPath({ done, onOpen, openId }: { done: ReadonlySet<number>; onOpen: (id: number) => void; openId?: number }) {
  const states = new Map(pathState(done).map((s) => [s.id, s.state]));
  return (
    <div className="lpath">
      <div className="lpath-head">
        <span>{t("{done} of {total} lessons done", { done: done.size, total: LESSONS.length })}</span>
        <progress value={done.size} max={LESSONS.length} aria-label={t("Lessons progress")} />
        <p className="cap">{t("Nothing here is locked or required.")}</p>
      </div>
      {LEVELS.map((name, i) => (
        <section key={name} aria-labelledby={`lpath-l${i + 1}`}>
          <h3 id={`lpath-l${i + 1}`} className="level-heading">{t("Level {n} · {name}", { n: i + 1, name })}</h3>
          <ol className="lpath-list">
            {LESSONS.filter((l) => l.level === i + 1).map((l) => {
              const state = states.get(l.id) ?? "open";
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    className={`lpath-node is-${state}${openId === l.id ? " is-open" : ""}`}
                    aria-pressed={openId === l.id}
                    aria-label={state === "done" ? t("{title}, done", { title: l.title }) : undefined}
                    aria-current={state === "current" ? "step" : undefined}
                    onClick={() => onOpen(l.id)}
                  >
                    {state === "done" && (
                      <svg className="lpath-check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    )}
                    {state === "current" && <span className="lpath-pill">{t("Continue")}</span>}
                    <span className="lpath-title">{l.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
