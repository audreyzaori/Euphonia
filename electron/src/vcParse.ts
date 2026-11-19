// Pure helpers for the `vc:run` sidecar channel (no electron import, so
// scripts/test_vc_parse.js can load the compiled output).

import path from "node:path";

// Allow-set of renderer-callable commands.
// Anything else (incl. legacy analyze.py args like --output-root) is rejected.
const ALLOWED_FLAGS: Record<string, string[]> = {
  reference: ["--label"],
  sing: ["--melody", "--relative"],
  range: [],
  match: ["--target"],
};

// A reference label: trimmed, 1..80 UTF-16 units (same rule as validateSession).
export function validateLabel(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  return trimmed.length > 0 && trimmed.length <= 80 ? trimmed : null;
}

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
    const label = validateLabel(rest[1]);
    if (label === null) throw new Error("reference label must be 1-80 characters");
    if (!pickedPath) throw new Error("pick an audio file first");
    // One "--label=<text>" argument, so a label like "-x" is not read as a flag.
    return [cmd, pickedPath, `--label=${label}`, "--store-dir", storeDir];
  }
  if (cmd === "range" && rest.length !== 0) throw new Error("range expects no arguments");
  let extra: string[] = [];
  if (cmd === "sing") {
    // The name must be one of the files main listed, so no separators or "..".
    const relative = rest.length === 3 && rest[2] === "--relative";
    if ((rest.length !== 2 && !relative) || rest[0] !== "--melody" || !melodies.names.includes(rest[1])) {
      throw new Error("sing expects: --melody <known melody name> [--relative]");
    }
    extra = ["--melody", path.join(melodies.dir, `${rest[1]}.json`), ...(relative ? ["--relative"] : [])];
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

export interface SessionInput {
  kind: "sing" | "match";
  label: string;
  mode?: "exact" | "relative";
  hits?: number | null;
  voiced?: number | null;
  total?: number | null;
  mean_abs_cents?: number | null;
  transposition_cents?: number | null;
  low_hz?: number | null;
  high_hz?: number | null;
  offset_semitones?: number | null;
  shape_error_semitones?: number | null;
}
export type Session = SessionInput & { id: string; date: string };

const SESSION_NUMBERS = [
  "hits", "voiced", "total", "mean_abs_cents", "transposition_cents",
  "low_hz", "high_hz", "offset_semitones", "shape_error_semitones",
] as const;

// Whitelist-copy of a renderer-supplied record: unknown keys dropped, else null.
export function validateSession(input: unknown): SessionInput | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const r = input as Record<string, unknown>;
  if (r.kind !== "sing" && r.kind !== "match") return null;
  if (typeof r.label !== "string") return null;
  const label = r.label.trim();
  if (label.length < 1 || label.length > 80) return null;
  const out: SessionInput = { kind: r.kind, label };
  if (r.mode !== undefined) {
    if (r.mode !== "exact" && r.mode !== "relative") return null;
    out.mode = r.mode;
  }
  for (const k of SESSION_NUMBERS) {
    const v = r[k];
    if (v === undefined) continue;
    if (v !== null && !(typeof v === "number" && Number.isFinite(v))) return null;
    out[k] = v;
  }
  return out;
}

// Ids become file names, so: no separators, no "..", no drive prefix, no extension.
export function isSafeId(id: unknown): boolean {
  return typeof id === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id);
}

// Clip to delete for a target: only the BASENAME of source_path, inside dir. Null
// if it is not a plain file name (ADS "::$DATA", trailing dot/space, a .json).
export function safeClipPath(dir: string, sourcePath: unknown): string | null {
  if (typeof sourcePath !== "string" || /[\\/]$/.test(sourcePath)) return null;
  const name = path.win32.basename(sourcePath); // handles / and \ on every OS
  if (!name || name === "." || name === ".." || /[:*?"<>|\\\/\0]|[. ]$|\.json$/i.test(name)) return null;
  return resolveWithinBase(dir, name);
}

// A resolved path must stay within its base directory (traversal guard).
export function resolveWithinBase(baseDir: string, relativePath: string): string | null {
  const resolved = path.resolve(baseDir, relativePath);
  const normalizedBase = path.resolve(baseDir) + path.sep;
  if (resolved !== path.resolve(baseDir) && !resolved.startsWith(normalizedBase)) return null;
  return resolved;
}
