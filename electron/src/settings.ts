import { app, safeStorage } from "electron";
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "./envFile";
import { getUserDataRoot } from "./paths";

function getKeyFilePath(): string {
  return path.join(getUserDataRoot(), "gemini-key.enc");
}

function readEnvFileKey(): string | null {
  // dev: repo root (parent of electron/); packaged: next to the executable
  const dir = app.isPackaged ? path.dirname(process.execPath) : path.resolve(__dirname, "..", "..");
  try {
    return parseEnv(fs.readFileSync(path.join(dir, ".env"), "utf-8")).GEMINI_API_KEY || null;
  } catch {
    return null; // missing file = no key
  }
}

function getSavedKey(): string | null {
  const file = getKeyFilePath();
  if (!fs.existsSync(file)) return null;
  if (!safeStorage.isEncryptionAvailable()) return null;
  try {
    return safeStorage.decryptString(fs.readFileSync(file));
  } catch {
    return null;
  }
}

// Order: saved encrypted key, GEMINI_API_KEY env var, then a .env file.
export function getApiKey(): string | null {
  return getSavedKey() ?? (process.env.GEMINI_API_KEY || null) ?? readEnvFileKey();
}

// Where the key comes from, so the UI can say so. Never exposes the key itself.
export function getKeySource(): "saved" | "env" | null {
  if (getSavedKey()) return "saved";
  return (process.env.GEMINI_API_KEY || readEnvFileKey()) ? "env" : null;
}

export function setApiKey(key: string): void {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("OS-level encryption is not available on this machine.");
  }
  fs.mkdirSync(getUserDataRoot(), { recursive: true });
  fs.writeFileSync(getKeyFilePath(), safeStorage.encryptString(key));
}

export function clearApiKey(): void {
  const file = getKeyFilePath();
  if (fs.existsSync(file)) fs.rmSync(file);
}
