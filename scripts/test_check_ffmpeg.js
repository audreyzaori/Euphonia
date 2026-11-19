// `node scripts/test_check_ffmpeg.js` - checkFfmpeg and its direct-execution path.
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const script = path.join(__dirname, "check_ffmpeg.mjs");
const PTR = "version https://git-lfs.github.com/spec/v1\n";

async function main() {
  const { checkFfmpeg } = await import(require("node:url").pathToFileURL(script).href);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chkff-"));
  const mk = (name, buf) => { const f = path.join(dir, name); fs.writeFileSync(f, buf); return f; };
  try {
    const missing = path.join(dir, "nope.exe");
    const r1 = checkFfmpeg(missing);
    assert.strictEqual(r1.ok, false);
    assert.ok(r1.reason.includes(missing) && r1.reason.includes("git lfs pull"), r1.reason);

    const ptrFile = mk("ptr.exe", PTR + "oid sha256:" + "a".repeat(64) + "\nsize 110000000\n");
    const r2 = checkFfmpeg(ptrFile);
    assert.strictEqual(r2.ok, false);
    assert.ok(/Git LFS pointer/.test(r2.reason) && r2.reason.includes("git lfs pull"), r2.reason);

    const bigPtr = mk("bigptr.exe", Buffer.concat([Buffer.from(PTR), Buffer.alloc(2_000_000)]));
    const r3 = checkFfmpeg(bigPtr);
    assert.strictEqual(r3.ok, false);
    assert.ok(/Git LFS pointer/.test(r3.reason), r3.reason);

    const stub = mk("stub.exe", Buffer.concat([Buffer.from("MZ"), Buffer.alloc(498)]));
    const r4 = checkFfmpeg(stub);
    assert.strictEqual(r4.ok, false);
    assert.ok(/too small/.test(r4.reason), r4.reason);

    assert.strictEqual(new Set([r1.reason, r2.reason, r4.reason]).size, 3);

    const good = mk("good.exe", Buffer.concat([Buffer.from("MZ"), Buffer.alloc(2_000_000)]));
    assert.deepStrictEqual(checkFfmpeg(good).ok, true);

    // direct execution
    const run = (...a) => spawnSync(process.execPath, [script, ...a], { encoding: "utf8" });
    const bad = run(ptrFile);
    assert.strictEqual(bad.status, 1);
    assert.ok(/Git LFS pointer/.test(bad.stdout + bad.stderr));
    assert.strictEqual(run(good).status, 0);
    // default path: real binary locally, an LFS pointer (exit 1) on a CI checkout without LFS
    const real = path.join(__dirname, "..", "electron", "resources", "ffmpeg", "ffmpeg.exe");
    assert.strictEqual(run().status, checkFfmpeg(real).ok ? 0 : 1, "default path wiring");

    // reached through a directory link, import.meta.url is a realpath: the guard must still run
    const link = path.join(dir, "scriptlink");
    let linked = false;
    try { fs.symlinkSync(path.dirname(script), link, "junction"); linked = true; } catch (e) {
      console.log(`[SKIP] cannot create directory link (${e.code}); junction test not run`);
    }
    if (linked) {
      const viaLink = spawnSync(process.execPath, [path.join(link, "check_ffmpeg.mjs"), ptrFile], { encoding: "utf8" });
      assert.strictEqual(viaLink.status, 1, "guard runs through a junction");
    }
    console.log("[OK] check_ffmpeg tests passed");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
