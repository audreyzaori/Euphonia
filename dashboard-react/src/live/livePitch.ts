import { useEffect, useState } from "react";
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

export interface LivePitch {
  hz: number | null;
  centroidHz: number | null;
  clarity: number;
}

const IDLE: LivePitch = { hz: null, centroidHz: null, clarity: 0 };

export function useLivePitch(stream: MediaStream | null): LivePitch {
  const [live, setLive] = useState<LivePitch>(IDLE);

  useEffect(() => {
    if (!stream) {
      setLive(IDLE);
      return;
    }
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096; // ~85 ms at 48 kHz: several periods of a 60 Hz voice
    ctx.createMediaStreamSource(stream).connect(analyser);
    const detector = PitchDetector.forFloat32Array(analyser.fftSize);
    const wave = new Float32Array(analyser.fftSize);
    const db = new Float32Array(analyser.frequencyBinCount);
    const mags = new Float32Array(analyser.frequencyBinCount);
    let raf = 0;
    let last = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < UPDATE_MS) return;
      last = now;
      analyser.getFloatTimeDomainData(wave);
      const [pitch, clarity] = detector.findPitch(wave, ctx.sampleRate);
      const voiced = clarity >= MIN_CLARITY && pitch >= MIN_HZ && pitch <= MAX_HZ;
      let centroidHz: number | null = null;
      if (voiced) {
        analyser.getFloatFrequencyData(db);
        for (let i = 0; i < db.length; i++) mags[i] = Math.pow(10, db[i] / 20);
        centroidHz = spectralCentroid(mags, ctx.sampleRate);
      }
      setLive({ hz: voiced ? pitch : null, centroidHz, clarity });
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      void ctx.close();
    };
  }, [stream]);

  return live;
}
