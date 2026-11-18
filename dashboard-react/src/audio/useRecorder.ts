import { useEffect, useRef, useState } from "react";
import { getSavedDeviceId } from "./inputDevices";
import { partialTake, type Dropout } from "./partialTake";

// Saved device first; if it is unplugged, fall back to the system default.
async function openMic(): Promise<MediaStream> {
  const id = getSavedDeviceId();
  if (id) {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: id } } });
    } catch (e) {
      const name = (e as { name?: string }).name;
      if (name !== "OverconstrainedError" && name !== "NotFoundError") throw e;
    }
  }
  return navigator.mediaDevices.getUserMedia({ audio: true });
}

// Microphone capture shared by RecordButton, Singing and PhraseMatch. start()
// rejects if the mic can't be opened; stop() resolves with the recorded blob.
// If the mic track ends mid-take (headset sleeps, link drops) the recorder stops
// by itself and `dropout` is set; the owner then calls stop() as usual, which
// returns the partial take (or null if it was under a second).
export function useRecorder() {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const keepRef = useRef(true);
  const [dropout, setDropout] = useState<Dropout | null>(null);

  const release = () => recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
  useEffect(() => release, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function start(): Promise<void> {
    const stream = await openMic();
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    keepRef.current = true;
    setDropout(null);
    recorder.ondataavailable = (e) => chunksRef.current.push(e.data);
    const t0 = performance.now();
    stream.getAudioTracks()[0]?.addEventListener("ended", () => {
      if (recorder.state === "inactive") return;
      const take = partialTake(performance.now() - t0);
      keepRef.current = take.keep;
      setDropout({ seconds: take.seconds });
      recorder.stop();
    });
    recorder.start();
    recorderRef.current = recorder;
  }

  async function stop(): Promise<Blob | null> {
    const recorder = recorderRef.current;
    if (!recorder) return null;
    const blob: Blob = await new Promise((resolve) => {
      const done = () => resolve(new Blob(chunksRef.current, { type: recorder.mimeType }));
      if (recorder.state === "inactive") {
        release(); // already stopped by a dropout
        return done();
      }
      recorder.onstop = done;
      recorder.stop();
      release();
    });
    recorderRef.current = null;
    return keepRef.current ? blob : null;
  }

  return { start, stop, dropout };
}
