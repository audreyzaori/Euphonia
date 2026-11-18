// Tests electron/src/vcParse.ts. Needs a build first: `cd electron && npm run build`,
// then `node scripts/test_vc_parse.js`.
"use strict";
const assert = require("node:assert");
const { buildVcArgs, parseVcOutput } = require("../electron/dist/vcParse.js");

assert.deepStrictEqual(buildVcArgs(["reference", "a.wav", "--label", "x"], "D"),
  ["reference", "a.wav", "--label", "x", "--store-dir", "D"]);
assert.deepStrictEqual(buildVcArgs(["match", "a.wav"], "D"), ["match", "a.wav"]);
assert.deepStrictEqual(parseVcOutput('{"id":"a"}', 0, ""), { id: "a" });
assert.throws(() => parseVcOutput('{"error":"no voice"}', 1, ""), /no voice/);
assert.throws(() => parseVcOutput("", 1, "boom"), /boom/);
assert.throws(() => parseVcOutput('{"id":"a"}', 3, "oops"), /oops/);
console.log("[OK] vc parse tests passed");
