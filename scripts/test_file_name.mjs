// Tests dashboard-react/src/fileName.ts (Node strips the types): `node scripts/test_file_name.mjs`.
import assert from "node:assert";
import { fileNameOf } from "../dashboard-react/src/fileName.ts";

const bs = "\u005c";
assert.strictEqual(fileNameOf(["C:", "Users", "x", "reference-targets", "clip-abc123.wav"].join(bs)), "clip-abc123.wav");
assert.strictEqual(fileNameOf("/home/x/reference-targets/clip-abc123.wav"), "clip-abc123.wav");
assert.strictEqual(fileNameOf("clip-abc123.wav"), "clip-abc123.wav");
console.log("[OK] fileNameOf tests passed");
