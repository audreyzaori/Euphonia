import { useCallback, useEffect, useState } from "react";
import type { Session } from "../vg-bridge";
import { LineChart } from "./LineChart";
import { deleteOutcomeMessage, formatDate, headline, progressSeries, type Kind } from "../lib/progress";

const dash = (v: number | null | undefined, f: (n: number) => string) =>
  v == null || !Number.isFinite(v) ? "—" : f(v);

function numbers(s: Session): string {
  if (s.kind === "sing") {
    const rate = s.voiced && s.hits != null ? Math.round((s.hits / s.voiced) * 100) : null;
    return `landed ${dash(s.hits, String)} of ${dash(s.voiced, String)} sung notes (${dash(rate, (n) => `${n}%`)})`;
  }
  return `shape differed by ${dash(s.shape_error_semitones, (n) => `${n.toFixed(1)} semitones`)}`;
}

const TITLES: Record<Kind, string> = { sing: "Singing: notes landed (%)", match: "Phrase matching: shape difference (semitones)" };

export function Progress({ refreshKey }: { refreshKey: number }) {
  const vc = window.euphonia.vc;
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null); // kept apart so load() cannot clear it
  const [confirming, setConfirming] = useState(false);
  const locale = typeof navigator === "undefined" ? undefined : navigator.language;

  const load = useCallback(() => {
    vc?.listSessions()
      .then((s) => {
        setSessions(s);
        setError(null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [vc]);
  useEffect(load, [load, refreshKey]);

  useEffect(() => {
    if (!confirming) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setConfirming(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirming]);

  if (!vc) return <p className="cap">Your saved progress is in the desktop app only for now.</p>;

  async function act(kind: "one" | "all", fn: () => Promise<boolean | number>) {
    const listed = sessions?.length ?? 0;
    let msg: string | null;
    try {
      msg = deleteOutcomeMessage(kind, await fn(), listed);
    } catch (e) {
      msg = e instanceof Error ? e.message : String(e);
    }
    setActionError(msg);
    load();
  }

  const list = sessions ?? [];
  return (
    <>
      <p className="cap">
        Every scored take is saved here (numbers only, never audio). A trend is a compass, not a grade.
      </p>
      {error && <p className="cap" role="alert">Couldn't load your progress: {error}</p>}
      {actionError && <p className="cap" role="alert">{actionError}</p>}
      {sessions && list.length === 0 && !error && (
        <p className="cap">No results yet — record a singing or phrase take and it will show up here.</p>
      )}
      <div className="chart-grid">
        {(["sing", "match"] as const).map((kind) => {
          const series = progressSeries(list, kind);
          if (series.length < 2) return null;
          return (
            <div className="chart-card" key={kind}>
              <h3>{TITLES[kind]}</h3>
              <p className="cap" role="status">{headline(list, kind)}</p>
              <LineChart
                points={series.map((p, i) => ({ label: i + 1, y: kind === "sing" ? Math.round(p.value * 100) : Math.round(p.value * 10) / 10 }))}
              />
              <p className="cap">
                Take 1 = {formatDate(series[0].date, locale)}; take {series.length} ={" "}
                {formatDate(series[series.length - 1].date, locale)}
              </p>
            </div>
          );
        })}
      </div>
      {list.length > 0 && (
        <>
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 6, margin: "12px 0" }}>
            {list.map((s) => {
              const when = formatDate(s.date, locale);
              return (
                <li key={s.id} style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
                  <span className="cap">{when}</span>
                  <b>{s.kind === "sing" ? "Singing" : "Phrase"}</b>
                  <span>{s.label}</span>
                  <span className="cap">{numbers(s)}</span>
                  <button
                    className="settings-btn"
                    aria-label={`Delete result from ${when}`}
                    onClick={() => act("one", () => vc.deleteSession(s.id))}
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
          {confirming ? (
            <div role="group" aria-label="Confirm clearing history" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span>Delete all {list.length} saved results? This can't be undone.</span>
              <button
                className="settings-btn"
                onClick={() => {
                  setConfirming(false);
                  act("all", () => vc.clearSessions());
                }}
              >
                Yes, delete all
              </button>
              <button className="settings-btn" autoFocus onClick={() => setConfirming(false)}>
                Keep them
              </button>
            </div>
          ) : (
            <button className="settings-btn" onClick={() => setConfirming(true)}>
              Clear all history
            </button>
          )}
        </>
      )}
    </>
  );
}
