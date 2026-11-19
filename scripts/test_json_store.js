// Tests electron/src/jsonStore.ts. Needs a build first: `cd electron && npm run build`,
// then `node scripts/test_json_store.js`.
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const S = require("../electron/dist/jsonStore.js");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "vc-store-"));
let n = 0;
const mk = () => {
  const d = path.join(root, `d${n++}`);
  fs.mkdirSync(d);
  return d;
};
const put = (d, name, v) => fs.writeFileSync(path.join(d, name), typeof v === "string" ? v : JSON.stringify(v));
const sess = (id, date, label = "x") => ({ id, date, kind: "sing", label });

try {
  // writeJsonAtomic
  let d = mk();
  S.writeJsonAtomic(path.join(d, "a.json"), { k: 1 });
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(d, "a.json"), "utf-8")), { k: 1 });
  assert.deepStrictEqual(fs.readdirSync(d), ["a.json"]);
  S.writeJsonAtomic(path.join(d, "a.json"), { k: 2 }); // overwrite
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(d, "a.json"), "utf-8")), { k: 2 });
  fs.mkdirSync(path.join(d, "dest.json")); // rename onto a directory fails
  assert.throws(() => S.writeJsonAtomic(path.join(d, "dest.json"), {}));
  assert.ok(!fs.existsSync(path.join(d, "dest.json.tmp")), "tmp cleaned after failed rename");

  // readJsonDir / listIds / listSessions ignore .tmp, bad files, missing folders, file paths
  d = mk();
  put(d, "abc.json.tmp", sess("abc", "2024-01-01"));
  put(d, "bad.json", "{oops");
  put(d, "ok.json", { v: 1 });
  assert.deepStrictEqual(S.readJsonDir(d), [{ id: "ok", data: { v: 1 } }]);
  assert.deepStrictEqual(S.listIds(d).sort(), ["bad", "ok"]); // no parsing
  assert.deepStrictEqual(S.listSessions(d), []);
  const missing = path.join(root, "nope");
  assert.deepStrictEqual(S.readJsonDir(missing), []);
  assert.deepStrictEqual(S.listIds(missing), []);
  const aFile = path.join(d, "ok.json");
  assert.deepStrictEqual(S.readJsonDir(aFile), []);
  assert.deepStrictEqual(S.listIds(aFile), []);

  // listSessions
  d = mk();
  put(d, "old.json", sess("old", "2024-01-01T00:00:00.000Z"));
  put(d, "new.json", sess("new", "2025-01-01T00:00:00.000Z"));
  put(d, "mismatch.json", sess("other", "2025-06-01T00:00:00.000Z"));
  put(d, "invalid.json", { id: "invalid", date: "2025-02-01", kind: "nope", label: "x" });
  put(d, "corrupt.json", "{");
  assert.deepStrictEqual(S.listSessions(d).map((s) => s.id), ["new", "old"]);

  // saveSession
  d = path.join(root, "fresh");
  const bad = S.saveSession(d, { kind: "x" });
  assert.ok(bad.error);
  assert.ok(!fs.existsSync(d), "invalid input writes nothing");
  const saved = S.saveSession(d, { kind: "match", label: " hi ", extra: 1 });
  assert.strictEqual(saved.label, "hi");
  assert.ok(saved.id && saved.date && !("extra" in saved));
  assert.deepStrictEqual(S.listSessions(d), [saved]);
  assert.deepStrictEqual(fs.readdirSync(d), [`${saved.id}.json`]);

  // deleteSession
  d = mk();
  put(d, "a.json", sess("a", "2024-01-01"));
  put(d, "b.json", sess("b", "2024-01-02"));
  for (const x of ["zzz", 5, null, "..", "a/b"]) assert.strictEqual(S.deleteSession(d, x), false);
  assert.strictEqual(fs.readdirSync(d).length, 2);
  assert.strictEqual(S.deleteSession(d, "a"), true);
  assert.deepStrictEqual(fs.readdirSync(d), ["b.json"]);

  // clearSessions
  d = mk();
  put(d, "a.json", sess("a", "2024-01-01"));
  put(d, "b.json", sess("b", "2024-01-02"));
  put(d, "notes.txt", "hi");
  put(d, "corrupt.json", "{");
  assert.strictEqual(S.clearSessions(d), 2);
  assert.deepStrictEqual(fs.readdirSync(d).sort(), ["corrupt.json", "notes.txt"]);

  // deleteTarget
  d = mk();
  put(d, "t1.json", { id: "t1", source_path: "t1.wav" });
  put(d, "t1.wav", "x");
  assert.strictEqual(S.deleteTarget(d, "nope"), false);
  assert.strictEqual(S.deleteTarget(d, "../t1"), false);
  assert.strictEqual(S.deleteTarget(d, 5), false);
  assert.strictEqual(S.deleteTarget(d, "t1"), true);
  assert.deepStrictEqual(fs.readdirSync(d), []);
  put(d, "t2.json", { id: "t2", source_path: "gone.wav" }); // clip missing
  assert.strictEqual(S.deleteTarget(d, "t2"), true);
  assert.deepStrictEqual(fs.readdirSync(d), []);
  put(d, "t3.json", { id: "t3", source_path: "adir" }); // clip is a directory
  fs.mkdirSync(path.join(d, "adir"));
  assert.strictEqual(S.deleteTarget(d, "t3"), true);
  assert.ok(!fs.existsSync(path.join(d, "t3.json")));

  // traversal: nothing outside the folder is touched
  const outside = path.join(root, "x.wav");
  for (const sp of ["../../x.wav", "..\\..\\x.wav", "C:\\Windows\\x.wav", "\\\\server\\share\\x.wav", outside]) {
    const dd = path.join(mk(), "inner");
    fs.mkdirSync(dd);
    fs.writeFileSync(outside, "keep");
    put(dd, "t.json", { id: "t", source_path: sp });
    assert.strictEqual(S.deleteTarget(dd, "t"), true);
    assert.ok(fs.existsSync(outside), `outside file survived for ${sp}`);
  }
  // listTargets: only plain objects with string id and label reach the renderer
  d = mk();
  put(d, "n.json", "null");
  put(d, "l.json", "[1]");
  put(d, "noid.json", { label: "x" });
  put(d, "numid.json", { id: 3, label: "x" });
  put(d, "ok.json", { id: "ok", label: "Fine" });
  assert.deepStrictEqual(S.listTargets(d), [{ id: "ok", label: "Fine" }]);
  console.log("test_json_store: ok");
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
