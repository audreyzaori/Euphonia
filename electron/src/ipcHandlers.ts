import { app, ipcMain, BrowserWindow, dialog } from "electron";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { runAnalyze, runVcCommand } from "./sidecar";
import { buildVcArgs, isValidMelody, takeFor } from "./vcParse";
import { readJsonDir, listTargets, listIds, listSessions, saveSession, deleteSession, clearSessions, deleteTarget } from "./jsonStore";
import { getReferenceTargetsDir, getMelodiesDir, getSessionsDir } from "./paths";
import { getApiKey, getKeySource, setApiKey, clearApiKey } from "./settings";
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
        ids: cmd === "match" ? listIds(getReferenceTargetsDir()) : [],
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
    return listTargets(getReferenceTargetsDir());
  });

  ipcMain.handle("vc:deleteTarget", (_event, id: unknown) => deleteTarget(getReferenceTargetsDir(), id));

  ipcMain.handle("vc:saveSession", (_event, input: unknown) => saveSession(getSessionsDir(), input));
  ipcMain.handle("vc:listSessions", () => listSessions(getSessionsDir()));
  ipcMain.handle("vc:deleteSession", (_event, id: unknown) => deleteSession(getSessionsDir(), id));
  ipcMain.handle("vc:clearSessions", () => clearSessions(getSessionsDir()));

  ipcMain.handle("updates:install", () => installUpdate());

  ipcMain.handle("settings:getStatus", () => ({ hasKey: getApiKey() !== null, source: getKeySource() }));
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
