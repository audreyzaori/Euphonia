// Fills dashboard-react/src/i18n/es.json using the LOCAL Ollama models only (no Claude tokens):
//   translategemma:12b translates in batches (one string per line); no polish pass (the `traducir` tool adds one with
//   gemma4:12b + the espanol-natural rules, use it for long prose if the result needs it)
// Resumable: only strings missing from es.json are translated, and es.json is saved after every batch.
//   node scripts/translate_i18n.mjs
// Needs Ollama running with translategemma:12b and gemma4:12b. Same prompts as "Claude's Assistant"/local_assistant.py.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const esPath = path.join(here, "..", "dashboard-react", "src", "i18n", "es.json");
const OLLAMA = process.env.OLLAMA_URL ?? "http://localhost:11434";
const KEEP = "Keep code, identifiers, file paths, URLs, numbers, emoji and symbols (such as · — # % Hz) exactly as they are; translate only the prose.";
const GLOSSARY = "Terminology (voice training app): take = toma, pitch = tono, resonance = resonancia, brighter = más brillante, darker = más oscuro, calibrate = calibrar, the map = el mapa.";

const es = JSON.parse(readFileSync(esPath, "utf8"));
const save = () => writeFileSync(esPath, JSON.stringify(Object.fromEntries(Object.entries(es).sort(([a], [b]) => (a < b ? -1 : 1))), null, 2) + "\n");

async function generate(model, prompt) {
  const r = await fetch(`${OLLAMA}/api/generate`, {
    method: "POST",
    body: JSON.stringify({ model, prompt, stream: false, think: false, options: { num_ctx: 8192, temperature: 0.1 } }),
  });
  if (!r.ok) throw new Error(`Ollama ${r.status}`);
  return (await r.json()).response.trim();
}

const ph = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
// the model translates placeholder names ({formants} -> {formantes}); send {1},{2},.. and map them back
const protect = (s) => { const names = [...new Set(s.match(/\{\w+\}/g) ?? [])]; return [names.reduce((t, n, i) => t.split(n).join(`{${i + 1}}`), s), names]; };
const restore = (s, names) => s.replace(/\{(\d+)\}/g, (m, d) => names[d - 1] ?? m);
const split = (s) => s.match(/^(\s*)(.*?)(\s*)$/s).slice(1); // [lead, body, tail]

const translatePrompt = (body) =>
  "You are a professional English (en) to Spanish (es) translator. Your goal is to accurately convey the meaning and nuances of the " +
  "original English text while adhering to Spanish grammar, vocabulary, and cultural sensitivities. Produce only the Spanish translation, " +
  "without any additional explanations or commentary. Each input line is a separate UI text: output exactly one translated line per input line, " +
  `in the same order, and never merge or split lines. Keep {placeholders} in curly braces unchanged. Address the reader informally (tú). ${GLOSSARY} ${KEEP} ` +
  `Please translate the following English text into Spanish:\n\n\n${body}`;

// Translate a list of bodies (no surrounding whitespace); returns an array of the same length or throws.
async function translateList(items, model, makePrompt) {
  if (items.length === 0) return [];
  const out = (await generate(model, makePrompt(items.join("\n")))).split("\n").map((l) => l.trim()).filter((l) => l !== "");
  const ok = out.length === items.length && out.every((o, i) => o && ph(o) === ph(items[i]));
  if (ok) return out;
  if (items.length === 1) throw new Error(`bad single result: ${JSON.stringify(items[0])} -> ${JSON.stringify(out)}`);
  const mid = items.length >> 1; // the model merged/split lines or broke a placeholder: halve and retry
  return [...(await translateList(items.slice(0, mid), model, makePrompt)), ...(await translateList(items.slice(mid), model, makePrompt))];
}

const strings = execFileSync("node", [path.join(here, "extract_i18n.mjs"), "--missing"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
  .split("\n").filter(Boolean).map((l) => JSON.parse(l));
const multi = strings.filter((s) => s.includes("\n"));
const todo = strings.filter((s) => !s.includes("\n") && split(s)[1]);
console.log(`${todo.length} to translate (${multi.length} multi-line skipped, translate by hand)`);

const failed = [];
let i = 0;
while (i < todo.length) {
  let n = 0, chars = 0; // batch: up to 25 strings / 1500 chars
  while (i + n < todo.length && n < 25 && chars < 1500) chars += todo[i + n++].length;
  const batch = todo.slice(i, i + n);
  i += n;
  const parts = batch.map(split);
  const prot = parts.map((p) => protect(p[1]));
  try {
    const out = await translateList(prot.map((p) => p[0]), "translategemma:12b", translatePrompt);
    batch.forEach((s, k) => { es[s] = parts[k][0] + restore(out[k], prot[k][1]) + parts[k][2]; });
  } catch (e) {
    console.error("batch failed:", e.message, JSON.stringify(batch.slice(0, 2)));
    failed.push(...batch);
  }
  save();
  console.log(`translated ${Math.min(i, todo.length)}/${todo.length}`);
}

console.log(failed.length ? `FAILED (${failed.length}):\n${failed.map((s) => JSON.stringify(s)).join("\n")}` : "all translated");
