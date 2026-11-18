import { useEffect, useState } from "react";
import type { Recording } from "../types";
import type { ReferenceTarget } from "../vg-bridge";
import { fmt } from "../zones";
import { StatCard } from "./StatCard";
import { PhraseMatch } from "./PhraseMatch";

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

  const reload = () => vc?.listTargets().then(setTargets).catch(() => setTargets([]));
  useEffect(() => {
    reload();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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

  return (
    <>
      <p className="cap">
        Import a clip of a sound you'd like to explore. These numbers are a compass beside your own
        baseline, not a verdict.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0 16px" }}>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="name this target (e.g. bright 'ah')"
          aria-label="Reference target name"
        />
        <button className="settings-btn" disabled={busy} onClick={importClip}>
          {busy ? "Listening…" : "Import reference clip"}
        </button>
      </div>
      {message && <p className="cap">Couldn't use that clip: {message}</p>}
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
        <PhraseMatch key={t.id} target={t} onRecordingChange={onRecordingChange} onSaved={onSaved} />
      ))}
    </>
  );
}
