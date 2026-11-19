// Runs the reference clips through the same live measure the app uses (pitchy + a Web-Audio-like
// spectrum + resonanceRaw with f0) and compares it with the Praat F2 stored in reference.json.
// Answers: does the live brightness track real F2 across real speakers, and where do real voices sit?
// Run: node scripts/measure_clips.mjs   (needs ffmpeg: electron/resources/ffmpeg/ffmpeg.exe or on PATH)
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dash = path.join(root, "dashboard-react");
const { PitchDetector } = await import(pathToFileURL(path.join(dash, "node_modules/pitchy/index.js")).href);
const { resonanceRaw } = await import(pathToFileURL(path.join(dash, "src/live/resonance.ts")).href);
const refs = JSON.parse(readFileSync(path.join(dash, "public/reference.json"), "utf8"));
const ffmpegLocal = path.join(root, "electron/resources/ffmpeg/ffmpeg.exe");
const ffmpeg = existsSync(ffmpegLocal) ? ffmpegLocal : "ffmpeg";

const SR = 48000, N = 4096, HOP = 2400, GATE_DB = -50, MIN_CLARITY = 0.8;

function decode(file) {
  const r = spawnSync(ffmpeg, ["-v", "error", "-i", file, "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"], { maxBuffer: 1 << 29 });
  if (r.status !== 0) throw new Error(`ffmpeg failed for ${file}: ${r.stderr}`);
  const b = r.stdout;
  return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.byteLength / 4));
}

// radix-2 FFT, in place
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
}

const blackman = Float64Array.from({ length: N }, (_, i) => {
  const a = 0.16;
  return (1 - a) / 2 - 0.5 * Math.cos((2 * Math.PI * i) / N) + (a / 2) * Math.cos((4 * Math.PI * i) / N);
});

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : NaN; };
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const pearson = (x, y) => {
  const mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxy / Math.sqrt(sxx * syy);
};
function fitLine(x, y) {
  const mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0;
  for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; }
  const a = sxy / sxx, b = my - a * mx;
  const res = x.map((xi, i) => y[i] - (a * xi + b));
  const sd = Math.sqrt(res.reduce((s, r) => s + r * r, 0) / Math.max(1, x.length - 2));
  return { a, b, sd };
}

const detector = PitchDetector.forFloat32Array(N);
const rows = [];
for (const r of refs) {
  const wave = decode(path.join(dash, "public", r.audio));
  const re = new Float64Array(N), im = new Float64Array(N), smooth = new Float32Array(N / 2);
  const raws = [], pitches = [], frames = [];
  const frame = new Float32Array(N), mags = new Float32Array(N / 2);
  for (let s = 0; s + N <= wave.length; s += HOP) {
    frame.set(wave.subarray(s, s + N));
    let sq = 0;
    for (let i = 0; i < N; i++) { sq += frame[i] * frame[i]; re[i] = frame[i] * blackman[i]; im[i] = 0; }
    const levelDb = 20 * Math.log10(Math.sqrt(sq / N) || 1e-5);
    fft(re, im);
    for (let k = 0; k < N / 2; k++) smooth[k] = 0.8 * smooth[k] + 0.2 * (Math.hypot(re[k], im[k]) / N); // AnalyserNode smoothing
    if (levelDb < GATE_DB) continue;
    const [pitch, clarity] = detector.findPitch(frame, SR);
    if (!(clarity >= MIN_CLARITY && pitch >= 60 && pitch <= 1100)) continue; // voiced frames only, as in the app
    mags.set(smooth);
    raws.push(resonanceRaw(mags, SR, pitch));
    pitches.push(pitch);
    frames.push({ t: (s + N / 2) / SR, raw: raws[raws.length - 1], f0: pitch });
  }
  rows.push({ label: r.label, g: r.gender, f2: r.formants.f2_hz, f0ref: r.pitch.mean_hz,
    audio: r.audio, frames, raw: median(raws), q1: q(raws, 0.25), q3: q(raws, 0.75), f0: median(pitches), n: raws.length });
}

console.log("label".padEnd(26), "g  F2(praat)  f0(live)  raw(median)  [q1..q3]   frames");
for (const w of rows) {
  console.log(w.label.slice(0, 25).padEnd(26), w.g, String(Math.round(w.f2)).padStart(8), String(Math.round(w.f0)).padStart(9),
    w.raw.toFixed(1).padStart(11), `[${w.q1.toFixed(1)}..${w.q3.toFixed(1)}]`.padStart(14), String(w.n).padStart(6));
}
const ok = rows.filter((w) => Number.isFinite(w.raw) && Number.isFinite(w.f2));
const raw = ok.map((w) => w.raw), f2 = ok.map((w) => w.f2), f0 = ok.map((w) => w.f0);
const fit = fitLine(raw, f2);
const resRaw = (() => { const l = fitLine(f0, raw); return raw.map((r, i) => r - (l.a * f0[i] + l.b)); })();
const resF2 = (() => { const l = fitLine(f0, f2); return f2.map((r, i) => r - (l.a * f0[i] + l.b)); })();
console.log(`\nspeakers: ${ok.length}`);
console.log(`corr(raw, F2)                 r = ${pearson(raw, f2).toFixed(2)}`);
console.log(`corr(raw, pitch)              r = ${pearson(raw, f0).toFixed(2)}   (should be near 0 if raw ignores pitch)`);
console.log(`corr(F2, pitch)               r = ${pearson(f2, f0).toFixed(2)}   (what speakers actually do)`);
console.log(`corr(raw, F2) pitch removed   r = ${pearson(resRaw, resF2).toFixed(2)}`);
console.log(`line F2 = ${fit.a.toFixed(1)} * raw + ${fit.b.toFixed(0)}   residual sd = ${fit.sd.toFixed(0)} Hz`);
const byG = (g) => ok.filter((w) => w.g === g).map((w) => w.raw);
console.log(`raw median: women ${median(byG("f")).toFixed(1)} (p10 ${q(byG("f"), 0.1).toFixed(1)}, p90 ${q(byG("f"), 0.9).toFixed(1)}), men ${median(byG("m")).toFixed(1)}`);
console.log(`all speakers raw p10 ${q(raw, 0.1).toFixed(1)}  p50 ${median(raw).toFixed(1)}  p90 ${q(raw, 0.9).toFixed(1)}`);

// --dump <file>: per-frame values, so a Praat script can compare them frame by frame (within one speaker)
const di = process.argv.indexOf("--dump");
if (di > 0) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(process.argv[di + 1], JSON.stringify(rows.map((w) => ({ label: w.label, g: w.g, audio: w.audio, frames: w.frames }))));
}
