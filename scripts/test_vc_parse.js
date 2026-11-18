// Tests electron/src/vcParse.ts. Needs a build first: `cd electron && npm run build`,
// then `node scripts/test_vc_parse.js`.
"use strict";
const assert = require("node:assert");
const { buildVcArgs, parseVcOutput } = require("../electron/dist/vcParse.js");

assert.deepStrictEqual(buildVcArgs(["reference", "--label", "x"], "D", "P.wav"),
  ["reference", "P.wav", "--label", "x", "--store-dir", "D"]);
assert.throws(() => buildVcArgs(["x.wav", "--label", "l", "--output-root", "C:/any"], "D", "P"), /unknown vc command/);
assert.throws(() => buildVcArgs(["reference", "--output-root", "C:/any"], "D", "P"), /flag not allowed/);
assert.throws(() => buildVcArgs(["reference", "--label", "x", "--store-dir", "E"], "D", "P"), /flag not allowed/);
assert.throws(() => buildVcArgs(["reference", "C:/secret.wav", "--label", "x"], "D", "P"), /expects/);
assert.throws(() => buildVcArgs(["reference", "--label", "x"], "D", null), /pick an audio/);
assert.throws(() => buildVcArgs("nope", "D", "P"), /string\[\]/);
assert.deepStrictEqual(parseVcOutput('{"id":"a"}', 0, ""), { id: "a" });
assert.throws(() => parseVcOutput('{"error":"no voice"}', 1, ""), /no voice/);
assert.throws(() => parseVcOutput("", 1, "boom"), /boom/);
assert.throws(() => parseVcOutput('{"id":"a"}', 3, "oops"), /oops/);
console.log("[OK] vc parse tests passed");
