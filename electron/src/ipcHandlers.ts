import { app, ipcMain, BrowserWindow, dialog } from "electron";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { runAnalyze, runVcCommand } from "./sidecar";
import { buildVcArgs, isValidMelody, takeFor, validateSession, isSafeId, safeClipPath, type Session } from "./vcParse";
import { getReferenceTargetsDir, getMelodiesDir, getSessionsDir } from "./paths";
import { getApiKey, setApiKey, clearApiKey } from "./settings";
import type { RecordingSummary } from "./gemini";
import { generateInsight, regenerateWithGemini, readCachedInsight } from "./insights";
import { deleteRecording, deleteAllRecordings, exportRecordings } from "./recordings";
import { installUpdate } from "./updater";
import { chromeFor, writeCachedTheme } from "./theme";

interface CreateRecordingPayload {
  audioBase64: string;
  mimeType: string; // e.g. "audio/webm"
  label: string;
  note?: string;
}

function extFromMimeType(mimeType: string): string {
  if (mimeType.includes("webm")) return ".webm";
  if (mimeType.includes("wav")) return ".wav";
  if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return ".mp3";
  return ".m4a";
}

export function registerIpcHandlers(win: BrowserWindow): void {
  ipcMain.handle("recordings:create", async (_event, payload: CreateRecordingPayload) => {
    const tempPath = path.join(
      os.tmpdir(),
      `voicegarden-${randomUUID()}${extFromMimeType(payload.mimeType)}`,
    );
    fs.writeFileSync(tempPath, Buffer.from(payload.audioBase64, "base64"));
    try {
      await runAnalyze({ audioTempPath: tempPath, label: payload.label, note: payload.note });
    } finally {
      fs.rmSync(tempPath, { force: true });
    }
  });

  ipcMain.handle("recordings:delete", (_event, id: number) => deleteRecording(id));
  ipcMain.handle("recordings:deleteAll", () => deleteAllRecordings());
  ipcMain.handle("recordings:export", () => exportRecordings(win));

  // The clip path never comes from the renderer: main remembers what the user
  // chose in the dialog and uses it for exactly one vc:run.
  let pickedPath: string | null = null;
  // Same for a sung take: the renderer hands over bytes and gets an opaque token;
  // main keeps token -> temp file, so concurrent takes never touch each other's
  // file, and each run deletes only its own.
  const takes = new Map<string, string>();
  const dropTake = (token: unknown) => {
    const p = typeof token === "string" ? takes.get(token) : undefined;
    try {
      if (p) fs.rmSync(p, { force: true });
    } catch {
      /* best effort: a sidecar may still hold the file (EBUSY) */
    }
    if (typeof token === "string") takes.delete(token);
  };
  app.on("will-quit", () => [...takes.keys()].forEach(dropTake));
  // Unreadable or malformed files are skipped so one bad file never hides the rest.
  const readJsonDir = (dir: string): { id: string; data: unknown }[] => {
    if (!fs.existsSync(dir)) return [];
    const out: { id: string; data: unknown }[] = [];
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      try {
        out.push({ id: f.slice(0, -".json".length), data: JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")) });
      } catch {
        /* skip */
      }
    }
    return out;
  };
  const listMelodies = () =>
    readJsonDir(getMelodiesDir())
      .filter((m) => isValidMelody(m.data))
      .map((m) => ({ name: m.id, notes: m.data }));
  ipcMain.handle("vc:setTake", (_event, audioBase64: unknown, mimeType: unknown) => {
    if (typeof audioBase64 !== "string" || typeof mimeType !== "string") {
      throw new Error("vc:setTake expects base64 audio and a mime type");
    }
    const token = randomUUID();
    const p = path.join(os.tmpdir(), `voicecoach-take-${randomUUID()}${extFromMimeType(mimeType)}`);
    fs.writeFileSync(p, Buffer.from(audioBase64, "base64"));
    takes.set(token, p);
    return token;
  });
  ipcMain.handle("vc:listMelodies", listMelodies);
  ipcMain.handle("vc:run", async (_event, args: unknown, takeToken?: unknown) => {
    try {
      const cmd = Array.isArray(args) ? args[0] : undefined;
      const melodies = { dir: getMelodiesDir(), names: cmd === "sing" ? listMelodies().map((m) => m.name) : [] };
      const targets = {
        dir: getReferenceTargetsDir(),
        ids: cmd === "match" ? readJsonDir(getReferenceTargetsDir()).map((t) => t.id) : [],
      };
      const argv = buildVcArgs(args, getReferenceTargetsDir(), pickedPath, takeFor(takes, takeToken), melodies, targets);
      if (cmd === "reference") pickedPath = null;
      return await runVcCommand(argv);
    } finally {
      dropTake(takeToken);
    }
  });
  ipcMain.handle("vc:pickAudio", async () => {
    const r = await dialog.showOpenDialog(win, {
      properties: ["openFile"],
      filters: [{ name: "Audio", extensions: ["wav", "mp3", "m4a", "flac", "ogg", "webm"] }],
    });
    pickedPath = r.canceled ? null : r.filePaths[0];
    return pickedPath ? path.basename(pickedPath) : null;
  });
  ipcMain.handle("vc:listTargets", () => {
    return readJsonDir(getReferenceTargetsDir()).map((t) => t.data);
  });

  ipcMain.handle("vc:deleteTarget", (_event, id: unknown) => {
    const dir = getReferenceTargetsDir();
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
  });

  // Only records that re-validate are returned; a hand-edited file never reaches the renderer raw.
  const listSessions = (): Session[] =>
    readJsonDir(getSessionsDir())
      .flatMap((s) => {
        const v = validateSession(s.data);
        const d = s.data as { id?: unknown; date?: unknown };
        return v && isSafeId(s.id) && d.id === s.id && typeof d.date === "string" ? [{ ...v, id: s.id, date: d.date }] : [];
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  ipcMain.handle("vc:saveSession", (_event, input: unknown) => {
    const v = validateSession(input);
    if (!v) return { error: "invalid session record" };
    const session: Session = { ...v, id: randomUUID(), date: new Date().toISOString() };
    try {
      fs.mkdirSync(getSessionsDir(), { recursive: true });
      fs.writeFileSync(path.join(getSessionsDir(), `${session.id}.json`), JSON.stringify(session));
    } catch (e) {
      return { error: `could not save session: ${e instanceof Error ? e.message : String(e)}` };
    }
    return session;
  });
  ipcMain.handle("vc:listSessions", listSessions);
  const rmSession = (id: string) => {
    try {
      fs.rmSync(path.join(getSessionsDir(), `${id}.json`), { force: true });
      return true;
    } catch {
      return false;
    }
  };
  ipcMain.handle("vc:deleteSession", (_event, id: unknown) =>
    isSafeId(id) && listSessions().some((s) => s.id === id) ? rmSession(id as string) : false,
  );
  ipcMain.handle("vc:clearSessions", () => listSessions().filter((s) => rmSession(s.id)).length);

  ipcMain.handle("updates:install", () => installUpdate());

  ipcMain.handle("settings:getStatus", () => ({ hasKey: getApiKey() !== null }));
  ipcMain.handle("settings:setKey", (_event, key: string) => setApiKey(key));
  ipcMain.handle("settings:clearKey", () => clearApiKey());

  ipcMain.handle("insights:get", (_event, recordingId: number) => readCachedInsight(recordingId));
  ipcMain.handle("insights:generate", (_event, recording: RecordingSummary) =>
    generateInsight(recording),
  );
  ipcMain.handle("insights:regenerateWithGemini", (_event, recording: RecordingSummary) =>
    regenerateWithGemini(recording),
  );

  ipcMain.on("theme:set", (_event, id: unknown) => {
    // The `id: string` on the preload side is only a compile-time promise —
    // a compromised or buggy renderer can send anything over the wire, so
    // main must not trust the payload's shape before it reaches theme.ts's
    // own-property lookup.
    if (typeof id !== "string") return;
    const chrome = chromeFor(id);
    writeCachedTheme(id);
    if (!win.isDestroyed()) {
      win.setTitleBarOverlay({
        color: chrome.titlebar,
        symbolColor: chrome.symbol,
        height: 40,
      });
    }
  });
}
