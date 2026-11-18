// Pure helpers for the `vc:run` sidecar channel (no electron import, so
// scripts/test_vc_parse.js can load the compiled output).

// Allow-set of renderer-callable commands. Tasks 6/7 add match/sing/range here.
// Anything else (incl. legacy analyze.py args like --output-root) is rejected.
const ALLOWED_FLAGS: Record<string, string[]> = { reference: ["--label"] };

// Validates renderer-supplied args and builds the sidecar argv. For `reference`
// the renderer sends only ["reference", "--label", text]; the clip path comes
// from main (what the user picked in the file dialog) and --store-dir is ours.
export function buildVcArgs(args: unknown, storeDir: string, pickedPath: string | null): string[] {
  if (!Array.isArray(args) || !args.every((a) => typeof a === "string")) {
    throw new Error("vc:run expects a string[]");
  }
  const [cmd, ...rest] = args as string[];
  if (!Object.hasOwn(ALLOWED_FLAGS, cmd)) throw new Error(`unknown vc command: ${cmd}`);
  const bad = rest.find((a) => a.startsWith("--") && !ALLOWED_FLAGS[cmd].includes(a));
  if (bad) throw new Error(`flag not allowed: ${bad}`);
  if (rest.length !== 2 || rest[0] !== "--label" || rest[1].startsWith("--")) {
    throw new Error("reference expects: --label <text>");
  }
  if (!pickedPath) throw new Error("pick an audio file first");
  return [cmd, pickedPath, ...rest, "--store-dir", storeDir];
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
