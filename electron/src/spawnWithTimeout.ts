// No electron import: scripts/test_spawn_timeout.js loads this from electron/dist.
import { spawn, spawnSync, type ChildProcess, type SpawnOptions } from "node:child_process";

export const liveChildren = new Set<ChildProcess>();

// The frozen PyInstaller exe spawns a child, so kill the whole tree.
function killTree(child: ChildProcess): void {
  if (child.pid === undefined) return;
  try {
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true });
    } else {
      try { process.kill(-child.pid, "SIGKILL"); } catch { child.kill("SIGKILL"); }
    }
  } catch { /* already gone */ }
}

export function killAllChildren(): void {
  for (const c of liveChildren) killTree(c);
}

export function spawnWithTimeout(
  cmd: string, args: string[], opts: SpawnOptions, timeoutMs: number,
): Promise<{ stdout: string; stderr: string; code: number | null }> {
  return new Promise((resolve, reject) => {
    // detached on posix so the child leads its own process group for kill(-pid)
    const child = spawn(cmd, args, { ...opts, detached: process.platform !== "win32" });
    liveChildren.add(child);
    let stdout = "";
    let stderr = "";
    let settled = false;
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      liveChildren.delete(child);
      fn();
    };
    const timer = setTimeout(() => {
      killTree(child);
      settle(() => reject(new Error(`analysis timed out after ${timeoutMs / 1000} s - try a shorter clip`)));
    }, timeoutMs);
    child.stdout?.on("data", (d) => (stdout += d.toString()));
    child.stderr?.on("data", (d) => (stderr += d.toString()));
    child.on("error", (e) => settle(() => reject(e)));
    child.on("close", (code) => settle(() => resolve({ stdout, stderr, code })));
  });
}
