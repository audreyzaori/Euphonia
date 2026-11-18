import { useEffect, useRef, useState } from "react";
import { PitchDetector } from "pitchy";

export const MIN_HZ = 60;
export const MAX_HZ = 1100;
const MIN_CLARITY = 0.8;
const UPDATE_MS = 50; // ~20 updates per second

export const hzToCents = (hz: number, refHz: number): number =>
  hz > 0 && refHz > 0 && Number.isFinite(hz) && Number.isFinite(refHz)
    ? 1200 * Math.log2(hz / refHz)
    : 0;

// Magnitude-weighted mean frequency; bin spacing is sampleRate / fftSize.
export function spectralCentroid(magnitudes: Float32Array, sampleRate: number): number {
  const binHz = sampleRate / (2 * magnitudes.length);
  let sum = 0;
  let weighted = 0;
  for (let i = 0; i < magnitudes.length; i++) {
    sum += magnitudes[i];
    weighted += magnitudes[i] * i * binHz;
  }
  return sum > 0 ? weighted / sum : 0;
}

export type LiveRange = "speech" | "singing";
export const RANGE_HZ: Record<LiveRange, [number, number]> = {
  speech: [80, 400],
  singing: [100, 1100],
};

// Position of hz on a log axis: 0 at lo, 1 at hi (unclamped).
export const logFraction = (hz: number, lo: number, hi: number): number =>
  Math.log(hz / lo) / Math.log(hi / lo);

// The part of [from, to] that is visible in [lo, hi], or null if none.
export function clipBand(from: number, to: number, lo: number, hi: number): [number, number] | null {
  const a = Math.max(from, lo);
  const b = Math.min(to, hi);
  return a < b ? [a, b] : null;
}

// Ring buffer: drop the oldest sample, append v (NaN = gap).
export function pushSample(buf: Float32Array, v: number | null): void {
  buf.copyWithin(0, 1);
  buf[buf.length - 1] = v ?? NaN;
}

export interface LivePitch {
  hz: number | null;
  centroidHz: number | null;
  clarity: number;
  error: string | null;
}

const IDLE: LivePitch = { hz: null, centroidHz: null, clarity: 0, error: null };

// onTick fires once per analysis tick with the voiced pitch (or null).
export function useLivePitch(
  stream: MediaStream | null,
  onTick?: (hz: number | null) => void,
): LivePitch {
  const [live, setLive] = useState<LivePitch>(IDLE);
  const tickRef = useRef(onTick);
  tickRef.current = onTick;

  useEffect(() => {
    setLive(IDLE);
    if (!stream) return;
    let raf = 0;
    let ctx: AudioContext | null = null;
    let cancelled = false;

    (async () => {
      try {
        ctx = new AudioContext();
        if (ctx.state === "suspended") await ctx.resume();
        if (cancelled) return;
        const c = ctx;
        const analyser = c.createAnalyser();
        analyser.fftSize = 4096; // ~85 ms at 48 kHz: several periods of a 60 Hz voice
        c.createMediaStreamSource(stream).connect(analyser);
        const detector = PitchDetector.forFloat32Array(analyser.fftSize);
        const wave = new Float32Array(analyser.fftSize);
        const db = new Float32Array(analyser.frequencyBinCount);
        const mags = new Float32Array(analyser.frequencyBinCount);
        let last = 0;

        const tick = (now: number) => {
          raf = requestAnimationFrame(tick);
          if (now - last < UPDATE_MS) return;
          last = now;
          analyser.getFloatTimeDomainData(wave);
          const [pitch, clarity] = detector.findPitch(wave, c.sampleRate);
          const voiced = clarity >= MIN_CLARITY && pitch >= MIN_HZ && pitch <= MAX_HZ;
          let centroidHz: number | null = null;
          if (voiced) {
            analyser.getFloatFrequencyData(db);
            for (let i = 0; i < db.length; i++) mags[i] = Math.pow(10, db[i] / 20);
            centroidHz = spectralCentroid(mags, c.sampleRate);
          }
          tickRef.current?.(voiced ? pitch : null);
          setLive({ hz: voiced ? pitch : null, centroidHz, clarity, error: null });
        };
        raf = requestAnimationFrame(tick);
      } catch (e) {
        void ctx?.close();
        ctx = null;
        if (!cancelled)
          setLive({ ...IDLE, error: `Couldn't start pitch analysis: ${e instanceof Error ? e.message : String(e)}` });
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      void ctx?.close();
    };
  }, [stream]);

  return live;
}
