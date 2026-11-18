import { useEffect, useRef } from "react";
import { getSavedDeviceId } from "./inputDevices";

// Saved device first; if it is unplugged, fall back to the system default.
async function openMic(): Promise<MediaStream> {
  const id = getSavedDeviceId();
  if (id) {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: id } } });
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      if (name !== "OverconstrainedError" && name !== "NotFoundError") throw e;
    }
  }
  return navigator.mediaDevices.getUserMedia({ audio: true });
}

// Microphone capture shared by RecordButton and Singing. start() rejects if the
// mic can't be opened; stop() resolves with the recorded blob.
export function useRecorder() {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const release = () => recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
  useEffect(() => release, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function start(): Promise<void> {
    const stream = await openMic();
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
