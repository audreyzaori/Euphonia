// Lists every English string wrapped in t("...") under dashboard-react/src (tests excluded).
//   node scripts/extract_i18n.mjs            all strings, one per line (JSON-encoded)
//   node scripts/extract_i18n.mjs --missing  only those es.json does not translate yet
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const src = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dashboard-react", "src");
const es = JSON.parse(readFileSync(path.join(src, "i18n", "es.json"), "utf8"));
const missingOnly = process.argv.includes("--missing");

function* walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f)) yield p;
  }
}

// t( "..." or '...' as the first argument; a lookbehind keeps out names like split( or format(
const re = /(?<![\w.$])t\(\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g;
const found = new Set();
for (const file of walk(src)) {
  for (const m of readFileSync(file, "utf8").matchAll(re)) {
    const raw = m[1];
    found.add(raw[0] === '"' ? JSON.parse(raw) : raw.slice(1, -1).replace(/\\'/g, "'"));
  }
}
const list = [...found].sort().filter((s) => !missingOnly || !(s in es));
for (const s of list) console.log(JSON.stringify(s));
console.error(`${list.length} string(s)${missingOnly ? " missing from es.json" : ""}`);
