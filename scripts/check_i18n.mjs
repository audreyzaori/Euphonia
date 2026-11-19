// Checks dashboard-react/src/i18n/es.json against the strings wrapped in t():
//   missing keys, stale keys, {placeholders} that differ, empty or code-like translations.
// Exit 1 when anything is wrong. Run: node scripts/check_i18n.mjs
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const es = JSON.parse(readFileSync(path.join(here, "..", "dashboard-react", "src", "i18n", "es.json"), "utf8"));
const used = execFileSync("node", [path.join(here, "extract_i18n.mjs")], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
  .split("\n").filter(Boolean).map((l) => JSON.parse(l));

const ph = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
const problems = [];
for (const k of used) {
  if (!(k in es)) { problems.push(`missing: ${JSON.stringify(k)}`); continue; }
  const v = es[k];
  if (!v || !v.trim()) problems.push(`empty: ${JSON.stringify(k)}`);
  else if (ph(k) !== ph(v)) problems.push(`placeholders differ: ${JSON.stringify(k)} -> ${JSON.stringify(v)}`);
  else if (/```|<\/?\w+>|\bundefined\b/.test(v) && !/```|<\/?\w+>/.test(k)) problems.push(`suspicious: ${JSON.stringify(v)}`);
}
for (const k of Object.keys(es)) if (!used.includes(k)) problems.push(`stale key (no t() uses it): ${JSON.stringify(k)}`);
for (const p of problems) console.log(p);
console.log(`${used.length} strings, ${Object.keys(es).length} translations, ${problems.length} problem(s)`);
process.exit(problems.length ? 1 : 0);
