import { useEffect, useReducer, useState } from "react";
import type { Recording } from "../types";
import type { ReferenceTarget } from "../vg-bridge";
import { fmt } from "../zones";
import { StatCard } from "./StatCard";
import { PhraseMatch } from "./PhraseMatch";
import { confirmReducer } from "../lib/deleteConfirm";

const formantLine = (f: (number | null)[]) =>
  `F1 ${fmt(f[0])} · F2 ${fmt(f[1])} · F3 ≈ ${fmt(f[2])} (rough) Hz`;

export function ReferenceImport({
  latest,
  onRecordingChange,
  onSaved,
}: {
  latest: Recording | null;
  onRecordingChange?: (id: string, recording: boolean) => void;
  onSaved?: () => void;
}) {
  const vc = window.euphonia.vc;
  const [targets, setTargets] = useState<ReferenceTarget[]>([]);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [confirm, dispatch] = useReducer(confirmReducer, { phase: "idle" });
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const setTargetBusy = (id: string, b: boolean) =>
    setBusyIds((prev) => {
      if (prev.has(id) === b) return prev;
      const next = new Set(prev);
      if (b) next.add(id);
      else next.delete(id);
      return next;
    });

  const reload = () => vc?.listTargets().then(setTargets).catch(() => setTargets([]));
  useEffect(() => {
    reload();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (confirm.phase !== "confirming") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dispatch({ type: "cancel" });
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirm.phase]);

  useEffect(() => {
    for (const id of busyIds) dispatch({ type: "busy", id });
  }, [busyIds]);

  if (!vc) {
    return <p className="cap">Reference targets are in the desktop app only for now.</p>;
  }

  async function importClip() {
    if (!(await vc!.pickAudio())) return;
    setBusy(true);
    setMessage(null);
    try {
      await vc!.run(["reference", "--label", label.trim() || "reference"]);
      setLabel("");
      await reload();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function removeTarget(id: string) {
    if (busyIds.has(id)) return;
    dispatch({ type: "confirm" });
    let failed = false;
    try {
      failed = !(await vc!.deleteTarget(id));
    } catch {
      failed = true;
    }
    setDeleteError(failed ? "Couldn't delete that reference — its clip may be in use. Try again in a moment." : null);
    dispatch({ type: "done" });
    await reload();
  }

  return (
    <>
      <p className="cap">
        Import a clip of a sound you'd like to explore. These numbers are a compass beside your own
        baseline, not a verdict.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0 16px" }}>
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="name this target (e.g. bright 'ah')"
          aria-label="Reference target name"
          maxLength={80}
        />
        <button className="text-btn" disabled={busy} onClick={importClip}>
          {busy ? "Listening…" : "Import reference clip"}
        </button>
      </div>
      {message && <p className="cap">Couldn't use that clip: {message}</p>}
      {deleteError && <p className="cap" role="alert">{deleteError}</p>}
      {targets.length === 0 && !message && (
        <p className="cap">No reference targets yet — pick a short clip with a steady voiced sound.</p>
      )}
      <div className="stat-grid">
        {targets.map((t) => (
          <div key={t.id} style={{ display: "contents" }}>
            <StatCard
              title={`Target: ${t.label}`}
              value={t.f0_median}
              unit="Hz"
              sub={`typical range (p10–p90) ${fmt(t.f0_p10)}–${fmt(t.f0_p90)} Hz · ${formantLine([t.f1, t.f2, t.f3])}`}
            />
            <StatCard
              title="Your latest take"
              value={latest?.pitch.median_hz}
              unit="Hz"
              sub={
                latest
                  ? `min–max ${fmt(latest.pitch.min_hz)}–${fmt(latest.pitch.max_hz)} Hz · ${formantLine([
                      latest.formants.f1_hz,
                      latest.formants.f2_hz,
                      latest.formants.f3_hz,
                    ])}`
                  : "record a take to see it here"
              }
            />
          </div>
        ))}
      </div>
      {targets.map((t) => (
        <div key={t.id}>
          <PhraseMatch target={t} onRecordingChange={onRecordingChange} onSaved={onSaved} onBusyChange={setTargetBusy} />
          {confirm.phase !== "idle" && confirm.id === t.id ? (
            <div role="group" aria-label={`Confirm deleting reference ${t.label}`} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span>Delete this reference and its copied clip? This can't be undone.</span>
              <button className="text-btn" disabled={confirm.phase === "deleting" || busyIds.has(t.id)} onClick={() => removeTarget(t.id)}>
                Delete
              </button>
              <button className="text-btn" autoFocus disabled={confirm.phase === "deleting"} onClick={() => dispatch({ type: "cancel" })}>
                Keep
              </button>
            </div>
          ) : (
            <button
              className="text-btn"
              aria-label={`Delete reference ${t.label}`}
              disabled={busyIds.has(t.id) || confirm.phase === "deleting"}
              onClick={() => {
                setDeleteError(null);
                dispatch({ type: "ask", id: t.id });
              }}
            >
              Delete
            </button>
          )}
        </div>
      ))}
    </>
  );
}
