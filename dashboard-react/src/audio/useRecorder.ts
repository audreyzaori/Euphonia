import { useEffect, useRef } from "react";

// Microphone capture shared by RecordButton and Singing. start() rejects if the
// mic can't be opened; stop() resolves with the recorded blob.
export function useRecorder() {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const release = () => recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
  useEffect(() => release, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function start(): Promise<void> {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (e) => chunksRef.current.push(e.data);
    recorder.start();
    recorderRef.current = recorder;
  }

  async function stop(): Promise<Blob | null> {
    const recorder = recorderRef.current;
    if (!recorder) return null;
    const blob: Blob = await new Promise((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunksRef.current, { type: recorder.mimeType }));
      recorder.stop();
      release();
    });
    recorderRef.current = null;
    return blob;
  }

  return { start, stop };
}
