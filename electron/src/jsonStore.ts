// JSON store for sessions and reference targets: no electron import, every function
// takes its folder, so scripts/test_json_store.js can load the compiled output.

import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { validateSession, isSafeId, safeClipPath, type Session } from "./vcParse";

// Write <file>.tmp then rename over the final name, so a crash never leaves a truncated file.
export function writeJsonAtomic(file: string, data: unknown): void {
  const tmp = `${file}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(data));
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e;
  }
}

// Names of *.json files (never .tmp), or [] when the folder is missing or not a folder.
function jsonNames(dir: string): string[] {
  try {
    return fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
}

export function listIds(dir: string): string[] {
  return jsonNames(dir).map((f) => f.slice(0, -".json".length));
}

// Unreadable or malformed files are skipped so one bad file never hides the rest.
export function readJsonDir(dir: string): { id: string; data: unknown }[] {
  const out: { id: string; data: unknown }[] = [];
  for (const id of listIds(dir)) {
    try {
      out.push({ id, data: JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), "utf-8")) });
    } catch {
      /* skip */
    }
  }
  return out;
}

// Targets reach the renderer as-is, so keep only plain objects with a string id and label.
export function listTargets(dir: string): unknown[] {
  return readJsonDir(dir)
    .map((t) => t.data)
    .filter((d) => {
      const o = d as { id?: unknown; label?: unknown } | null;
      return typeof o === "object" && o !== null && !Array.isArray(o) && typeof o.id === "string" && typeof o.label === "string";
    });
}

// Only records that re-validate are returned; a hand-edited file never reaches the renderer raw.
export function listSessions(dir: string): Session[] {
  return readJsonDir(dir)
    .flatMap((s) => {
      const v = validateSession(s.data);
      const d = s.data as { id?: unknown; date?: unknown };
      return v && isSafeId(s.id) && d.id === s.id && typeof d.date === "string" ? [{ ...v, id: s.id, date: d.date }] : [];
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function saveSession(dir: string, input: unknown): Session | { error: string } {
  const v = validateSession(input);
  if (!v) return { error: "invalid session record" };
  const session: Session = { ...v, id: randomUUID(), date: new Date().toISOString() };
  try {
    fs.mkdirSync(dir, { recursive: true });
    writeJsonAtomic(path.join(dir, `${session.id}.json`), session);
  } catch (e) {
    return { error: `could not save session: ${e instanceof Error ? e.message : String(e)}` };
  }
  return session;
}

const rmSession = (dir: string, id: string): boolean => {
  try {
    fs.rmSync(path.join(dir, `${id}.json`), { force: true });
    return true;
  } catch {
    return false;
  }
};

export function deleteSession(dir: string, id: unknown): boolean {
  return isSafeId(id) && listSessions(dir).some((s) => s.id === id) ? rmSession(dir, id as string) : false;
}

export function clearSessions(dir: string): number {
  return listSessions(dir).filter((s) => rmSession(dir, s.id)).length;
}

export function deleteTarget(dir: string, id: unknown): boolean {
  const t = isSafeId(id) ? readJsonDir(dir).find((x) => x.id === id) : undefined;
  if (!t) return false;
  try {
    const clip = safeClipPath(dir, (t.data as { source_path?: unknown } | null)?.source_path);
    fs.rmSync(path.join(dir, `${id as string}.json`), { force: true }); // JSON first: it is what the list shows
    try {
      if (clip) fs.rmSync(clip, { force: true });
    } catch {
      // best effort: a locked clip stays inside the app's own folder
    }
    return true;
  } catch {
    return false;
  }
}
