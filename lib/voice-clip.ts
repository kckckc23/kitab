import { loadJson, saveJson } from "@/lib/store";
import { toWav } from "@/lib/wav";

/** The recorded voice that can read pages aloud. It is kept only on this device. */

const CLIP_KEY = "kitab.voice.v1";
const NAME_KEY = "kitab.voiceName.v1";

/** Who the recorded voice belongs to, such as "Grandma". Empty when the reader did not say. */
export const loadVoiceName = () => loadJson<string>(NAME_KEY) ?? "";
export const saveVoiceName = (name: string) => saveJson(NAME_KEY, name);

export async function saveVoiceClip(audio: Blob): Promise<void> {
  const { wav, seconds } = await toWav(audio);
  if (seconds < 5) throw new Error("That was too short. Read the whole passage aloud, for about 10 seconds.");
  let binary = "";
  for (let i = 0; i < wav.length; i += 0x8000) binary += String.fromCharCode(...wav.subarray(i, i + 0x8000));
  try {
    window.localStorage.setItem(CLIP_KEY, btoa(binary));
  } catch {
    throw new Error("There is no room left on this device to keep the voice.");
  }
}

export function loadVoiceClip(): Blob | null {
  try {
    const saved = window.localStorage.getItem(CLIP_KEY);
    return saved ? new Blob([Uint8Array.from(atob(saved), (c) => c.charCodeAt(0))], { type: "audio/wav" }) : null;
  } catch {
    return null;
  }
}

export function deleteVoiceClip() {
  try { window.localStorage.removeItem(CLIP_KEY); window.localStorage.removeItem(NAME_KEY); } catch { /* nothing was stored */ }
}
