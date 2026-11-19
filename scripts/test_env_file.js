// Tests electron/src/envFile.ts. Needs a build first: `cd electron && npm run build`,
// then `node scripts/test_env_file.js`.
"use strict";
const assert = require("node:assert");
const { parseEnv } = require("../electron/dist/envFile.js");

assert.deepStrictEqual(parseEnv("# c\n\nGEMINI_API_KEY=abc\n"), { GEMINI_API_KEY: "abc" });
assert.deepStrictEqual(parseEnv('A="x y"\nB=\'z\'\n'), { A: "x y", B: "z" });
assert.deepStrictEqual(parseEnv("K=a=b==\n"), { K: "a=b==" });
assert.deepStrictEqual(parseEnv("A=1\r\nB=2\r\n"), { A: "1", B: "2" });
assert.deepStrictEqual(parseEnv("export K = v \n"), { K: "v" });
assert.strictEqual(parseEnv("OTHER=1\n").GEMINI_API_KEY, undefined);
assert.deepStrictEqual(parseEnv("GEMINI_API_KEY=\n"), { GEMINI_API_KEY: "" });
assert.deepStrictEqual(parseEnv("\uFEFFGEMINI_API_KEY=abc\r\n"), { GEMINI_API_KEY: "abc" }); // BOM from Notepad
assert.deepStrictEqual(parseEnv(""), {});
console.log("env file tests passed");
