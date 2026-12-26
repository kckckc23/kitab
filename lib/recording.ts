import { toWav } from "@/lib/wav";

export type Recording = { stop: () => void };

type Options = { maxMs: number; onDone: (audio: Blob) => void };

export const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined";

/** Records until `stop` is called or `maxMs` passes, then hands over the audio once. */
export async function startRecording({ maxMs, onDone }: Options): Promise<Recording> {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
  try {
    const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(mic, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    const stop = () => { if (recorder.state !== "inactive") recorder.stop(); };
    const timer = setTimeout(stop, maxMs);
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      clearTimeout(timer);
      mic.getTracks().forEach((t) => t.stop());
      onDone(new Blob(chunks, { type: recorder.mimeType }));
    };
    recorder.start();
    return { stop };
  } catch (e) {
    mic.getTracks().forEach((t) => t.stop());
    throw e;
  }
}

/** A form with the clip under `file`, as WAV so it works the same from every browser. */
export async function audioForm(audio: Blob, name: string): Promise<FormData> {
  const { wav } = await toWav(audio).catch(() => { throw new Error("Nothing was recorded. Hold the phone closer and try again."); });
  const form = new FormData();
  form.append("file", new File([wav], `${name}.wav`, { type: "audio/wav" }));
  return form;
}
