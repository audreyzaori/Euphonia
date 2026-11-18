import { ipcMain, BrowserWindow, dialog } from "electron";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { runAnalyze, runVcCommand } from "./sidecar";
import { buildVcArgs } from "./vcParse";
import { getReferenceTargetsDir, getMelodiesDir } from "./paths";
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
  // Same for a sung take: the renderer hands over bytes, main writes the temp
  // file, uses it for one vc:run and deletes it.
  let takePath: string | null = null;
  const dropTake = () => {
    if (takePath) fs.rmSync(takePath, { force: true });
    takePath = null;
  };
  const listMelodies = (): { name: string; notes: unknown }[] => {
    const dir = getMelodiesDir();
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => ({
        name: f.slice(0, -".json".length),
        notes: JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")),
      }));
  };
  ipcMain.handle("vc:setTake", (_event, audioBase64: unknown, mimeType: unknown) => {
    if (typeof audioBase64 !== "string" || typeof mimeType !== "string") {
      throw new Error("vc:setTake expects base64 audio and a mime type");
    }
    dropTake();
    takePath = path.join(os.tmpdir(), `voicecoach-take-${randomUUID()}${extFromMimeType(mimeType)}`);
    fs.writeFileSync(takePath, Buffer.from(audioBase64, "base64"));
  });
  ipcMain.handle("vc:listMelodies", listMelodies);
  const targetIds = (): string[] => {
    const dir = getReferenceTargetsDir();
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -".json".length));
  };
  ipcMain.handle("vc:run", async (_event, args: unknown) => {
    const melodies = { dir: getMelodiesDir(), names: listMelodies().map((m) => m.name) };
    const targets = { dir: getReferenceTargetsDir(), ids: targetIds() };
    const argv = buildVcArgs(args, getReferenceTargetsDir(), pickedPath, takePath, melodies, targets);
    const cmd = argv[0];
    if (cmd === "reference") pickedPath = null;
    try {
      return await runVcCommand(argv);
    } finally {
      if (cmd !== "reference") dropTake();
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
    const dir = getReferenceTargetsDir();
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")));
  });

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
