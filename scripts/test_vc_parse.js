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
const M = { dir: "M", names: ["scale", "my-song"] };
assert.deepStrictEqual(buildVcArgs(["sing", "--melody", "scale"], "D", null, "T.webm", M),
  ["sing", "T.webm", "--melody", require("node:path").join("M", "scale.json")]);
assert.deepStrictEqual(buildVcArgs(["range"], "D", null, "T.webm", M), ["range", "T.webm"]);
for (const bad of ["../x", "..", "a/b", "a\b", "C:/x.json", "nope", "scale.json", ""]) {
  assert.throws(() => buildVcArgs(["sing", "--melody", bad], "D", null, "T", M), /melody/);
}
assert.throws(() => buildVcArgs(["sing", "--melody", "scale", "--output-root", "x"], "D", null, "T", M), /flag not allowed/);
assert.throws(() => buildVcArgs(["sing", "--melody", "scale", "--store-dir", "x"], "D", null, "T", M), /flag not allowed/);
assert.throws(() => buildVcArgs(["sing", "C:/s.wav", "--melody", "scale"], "D", null, "T", M), /melody/);
assert.throws(() => buildVcArgs(["range", "C:/s.wav"], "D", null, "T", M), /range expects/);
assert.throws(() => buildVcArgs(["range", "--melody", "scale"], "D", null, "T", M), /flag not allowed/);
assert.throws(() => buildVcArgs(["sing", "--melody", "scale"], "D", "P.wav", null, M), /record a take/);
assert.throws(() => buildVcArgs(["range"], "D", null, null, M), /record a take/);
assert.deepStrictEqual(parseVcOutput('{"id":"a"}', 0, ""), { id: "a" });
assert.throws(() => parseVcOutput('{"error":"no voice"}', 1, ""), /no voice/);
assert.throws(() => parseVcOutput("", 1, "boom"), /boom/);
assert.throws(() => parseVcOutput('{"id":"a"}', 3, "oops"), /oops/);
console.log("[OK] vc parse tests passed");
