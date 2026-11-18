// Pure helpers for the `vc:run` sidecar channel (no electron import, so
// scripts/test_vc_parse.js can load the compiled output).

// Commands that save their result under the app's reference-targets folder.
export function buildVcArgs(args: string[], storeDir: string): string[] {
  return args[0] === "reference" ? [...args, "--store-dir", storeDir] : args;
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
