// Tests electron/src/spawnWithTimeout.ts. Needs `cd electron && npm run build`, then `node scripts/test_spawn_timeout.js`.
"use strict";
const assert = require("node:assert");
const { spawnWithTimeout, killAllChildren, liveChildren } = require("../electron/dist/spawnWithTimeout.js");

process.on("unhandledRejection", (e) => { console.error("unhandledRejection", e); process.exit(1); });
const node = process.execPath;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function gone(pid) {
  for (let i = 0; i < 20 && alive(pid); i++) await sleep(100);
  return !alive(pid);
}

(async () => {
  // (a) timeout kills the child
  let pid;
  const p = spawnWithTimeout(node, ["-e", "setTimeout(()=>{},60000)"], {}, 300);
  pid = [...liveChildren][0].pid;
  const t0 = Date.now();
  await assert.rejects(p, /timed out after/);
  assert.ok(Date.now() - t0 < 3000);
  assert.ok(await gone(pid), "child still alive after timeout");

  // (b) normal exit
  const r = await spawnWithTimeout(node, ["-e", "console.log('ok')"], {}, 5000);
  assert.strictEqual(r.stdout.trim(), "ok");
  assert.strictEqual(r.code, 0);

  // (c) exit right at the timeout: settles once either way
  await spawnWithTimeout(node, ["-e", "setTimeout(()=>{},200)"], {}, 200).then(() => {}, () => {});
  await sleep(500);

  // (d) killAllChildren
  const q = spawnWithTimeout(node, ["-e", "setTimeout(()=>{},60000)"], {}, 60000);
  const pid2 = [...liveChildren][0].pid;
  await sleep(300);
  killAllChildren();
  await q.then(() => {}, () => {});
  assert.ok(await gone(pid2), "killAllChildren left child alive");
  console.log("spawn_timeout ok");
})().catch((e) => { console.error(e); process.exit(1); });
