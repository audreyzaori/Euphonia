import { app } from "electron";
import { spawn } from "node:child_process";
import path from "node:path";
import { getReferenceTargetsDir, getUserDataRoot } from "./paths";
import { buildVcArgs, parseVcOutput } from "./vcParse";

export interface AnalyzeInput {
  audioTempPath: string;
  label: string;
  note?: string;
}

function getFfmpegBinPath(): string | null {
  if (!app.isPackaged) return null; // rely on ffmpeg already on PATH in dev
  const ext = process.platform === "win32" ? ".exe" : "";
  return path.join(process.resourcesPath, "ffmpeg", `ffmpeg${ext}`);
}

function getSidecarCommand(): { cmd: string; args: string[]; cwd: string } {
  const repoRoot = path.resolve(__dirname, "..", "..");
  if (!app.isPackaged) {
    return { cmd: "uv", args: ["run", "analyze.py"], cwd: repoRoot };
  }
  const ext = process.platform === "win32" ? ".exe" : "";
  const exe = path.join(process.resourcesPath, "sidecar", `analyze${ext}`);
  return { cmd: exe, args: [], cwd: process.resourcesPath };
}

function sidecarEnv(): NodeJS.ProcessEnv {
  const ffmpegBin = getFfmpegBinPath();
  return {
    ...process.env,
    ...(ffmpegBin ? { FFMPEG_BIN: ffmpegBin } : {}),
    // analyze.py prints emoji; on Windows a piped stdout falls back to the
    // OS ANSI codepage (cp1252), which can't encode them and crashes the
    // process. Force UTF-8 stdio regardless of console codepage.
    PYTHONIOENCODING: "utf-8",
  };
}

export function runAnalyze(input: AnalyzeInput): Promise<void> {
  const { cmd, args, cwd } = getSidecarCommand();
  const fullArgs = [
    ...args,
    input.audioTempPath,
    "--label",
    input.label,
    "--output-root",
    getUserDataRoot(),
  ];
  if (input.note) fullArgs.push("--note", input.note);

  const env = sidecarEnv();

  return new Promise((resolve, reject) => {
    const child = spawn(cmd, fullArgs, { cwd, env });
    let stderr = "";
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`analyze.py exited ${code}: ${stderr}`));
    });
  });
}

// Runs a Voice Coach command (`reference`, later `match`/`sing`/`range`) and
// resolves with the JSON object the sidecar prints on stdout.
export function runVcCommand(vcArgs: string[]): Promise<unknown> {
  const { cmd, args, cwd } = getSidecarCommand();
  const fullArgs = [...args, ...buildVcArgs(vcArgs, getReferenceTargetsDir())];
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, fullArgs, { cwd, env: sidecarEnv() });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", reject);
    child.on("close", (code) => {
      try {
        resolve(parseVcOutput(stdout, code, stderr));
      } catch (e) {
        reject(e);
      }
    });
  });
}
