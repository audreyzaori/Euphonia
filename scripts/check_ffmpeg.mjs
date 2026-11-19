// Packaging guard: `node scripts/check_ffmpeg.mjs [file]` (default: the bundled ffmpeg.exe).
import { openSync, readSync, closeSync, statSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const MIN_BYTES = 1_000_000;

export function checkFfmpeg(file) {
  let size;
  try { size = statSync(file).size; } catch {
    return { ok: false, reason: `ffmpeg.exe not found at ${file}; run \`git lfs pull\`.` };
  }
  const head = Buffer.alloc(64);
  const fd = openSync(file, "r");
  try { readSync(fd, head, 0, 64, 0); } finally { closeSync(fd); }
  if (head.toString("latin1").startsWith("version https://git-lfs")) {
    return { ok: false, reason: `${file} is a Git LFS pointer, not the real binary; run \`git lfs pull\`.` };
  }
  if (size < MIN_BYTES) {
    return { ok: false, reason: `${file} is ${size} bytes, too small to be a real ffmpeg build (expected >= ${MIN_BYTES}).` };
  }
  return { ok: true, reason: "ok" };
}

const here = path.dirname(fileURLToPath(import.meta.url));
// import.meta.url is a realpath, argv[1] may come through a junction/symlink: compare real paths
const isMain = () => {
  if (!process.argv[1]) return false;
  try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
};
if (isMain()) {
  const file = process.argv[2] ?? path.join(here, "..", "electron", "resources", "ffmpeg", "ffmpeg.exe");
  const { ok, reason } = checkFfmpeg(file);
  if (!ok) { console.error(reason); process.exit(1); }
}
