// Pure helpers for the `vc:run` sidecar channel (no electron import, so
// scripts/test_vc_parse.js can load the compiled output).

import path from "node:path";

// Allow-set of renderer-callable commands.
// Anything else (incl. legacy analyze.py args like --output-root) is rejected.
const ALLOWED_FLAGS: Record<string, string[]> = {
  reference: ["--label"],
  sing: ["--melody"],
  range: [],
  match: ["--target"],
};

// Validates renderer-supplied args and builds the sidecar argv. The renderer
// never supplies a filesystem path: `reference` uses the clip main got from the
// file dialog (pickedPath), `sing`/`range` use the take main wrote to a temp
// file (takePath), and `sing`'s melody is a *name* looked up in `melodies`, and `match`'s
// --target is an *id* looked up in `targets`.
export function buildVcArgs(
  args: unknown,
  storeDir: string,
  pickedPath: string | null,
  takePath: string | null = null,
  melodies: { dir: string; names: string[] } = { dir: "", names: [] },
  targets: { dir: string; ids: string[] } = { dir: "", ids: [] },
): string[] {
  if (!Array.isArray(args) || !args.every((a) => typeof a === "string")) {
    throw new Error("vc:run expects a string[]");
  }
  const [cmd, ...rest] = args as string[];
  if (!Object.hasOwn(ALLOWED_FLAGS, cmd)) throw new Error(`unknown vc command: ${cmd}`);
  const bad = rest.find((a) => a.startsWith("--") && !ALLOWED_FLAGS[cmd].includes(a));
  if (bad) throw new Error(`flag not allowed: ${bad}`);
  if (cmd === "reference") {
    if (rest.length !== 2 || rest[0] !== "--label" || rest[1].startsWith("--")) {
      throw new Error("reference expects: --label <text>");
    }
    if (!pickedPath) throw new Error("pick an audio file first");
    return [cmd, pickedPath, ...rest, "--store-dir", storeDir];
  }
  if (cmd === "range" && rest.length !== 0) throw new Error("range expects no arguments");
  let extra: string[] = [];
  if (cmd === "sing") {
    // The name must be one of the files main listed, so no separators or "..".
    if (rest.length !== 2 || rest[0] !== "--melody" || !melodies.names.includes(rest[1])) {
      throw new Error("sing expects: --melody <known melody name>");
    }
    extra = ["--melody", path.join(melodies.dir, `${rest[1]}.json`)];
  }
  if (cmd === "match") {
    // Same rule as melodies: only ids main listed, so no separators or "..".
    if (rest.length !== 2 || rest[0] !== "--target" || !targets.ids.includes(rest[1])) {
      throw new Error("match expects: --target <known reference id>");
    }
    extra = ["--reference", path.join(targets.dir, `${rest[1]}.json`)];
  }
  if (!takePath) throw new Error("record a take first");
  return [cmd, takePath, ...extra];
}

// A take is addressed by the opaque token setTake returned; unknown/stale -> null,
// which buildVcArgs reports as "record a take first".
export function takeFor(takes: Map<string, string>, token: unknown): string | null {
  return typeof token === "string" ? (takes.get(token) ?? null) : null;
}

// A melody file is a non-empty array (at most 500 notes) of {start_s >= 0, dur_s > 0, midi 0..127} numbers.
export function isValidMelody(x: unknown): boolean {
  const num = (n: Record<string, unknown>, k: string) => (typeof n[k] === "number" && Number.isFinite(n[k]) ? (n[k] as number) : NaN);
  return (
    Array.isArray(x) &&
    x.length > 0 &&
    x.length <= 500 &&
    x.every((n) => {
      if (!n || typeof n !== "object") return false;
      const r = n as Record<string, unknown>;
      const midi = num(r, "midi");
      return num(r, "dur_s") > 0 && num(r, "start_s") >= 0 && midi >= 0 && midi <= 127;
    })
  );
}

// The sidecar prints exactly one JSON object; failures are {"error": "..."}.
export function parseVcOutput(stdout: string, code: number | null, stderr: string): unknown {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new Error(`sidecar exited ${code} without JSON output: ${stderr.trim() || stdout.trim()}`);
  }
  const err = (parsed as { error?: unknown } | null)?.error;
  if (typeof err === "string") throw new Error(err);
  if (code !== 0) throw new Error(`sidecar exited ${code}: ${stderr.trim()}`);
  return parsed;
}
