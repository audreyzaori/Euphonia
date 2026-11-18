export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

// Plays [midi, seconds] tones in sequence with a sine and short ramps (no clicks).
// Resolves when finished; `stop()` ends it early. The AudioContext is always closed.
export function playTones(tones: [number, number][]): { done: Promise<void>; stop: () => void } {
  const ctx = new AudioContext();
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  let t = ctx.currentTime + 0.05;
  let last: OscillatorNode | null = null;
  gain.gain.setValueAtTime(0, t);
  for (const [midi, dur] of tones) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(midiToHz(midi), t);
    osc.connect(gain);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.2, t + 0.03);
    gain.gain.setValueAtTime(0.2, t + Math.max(dur - 0.05, 0.03));
    gain.gain.linearRampToValueAtTime(0, t + dur);
    osc.start(t);
    osc.stop(t + dur);
    last = osc;
    t += dur;
  }
  let finish!: () => void;
  const done = new Promise<void>((r) => (finish = r));
  const end = () => {
    finish();
    void ctx.close().catch(() => {});
  };
  if (last) last.onended = end;
  else end();
  return { done, stop: () => end() };
}
