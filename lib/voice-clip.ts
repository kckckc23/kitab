/** The recorded voice that can read pages aloud. It is kept only on this device. */

const CLIP_KEY = "kitab.voice.v1";
const RATE = 16000;

/** Converts a browser recording to 16 kHz mono WAV, which voice cloning needs. */
async function toWav(audio: Blob): Promise<{ wav: Uint8Array; seconds: number }> {
  const context = new AudioContext();
  const decoded = await context.decodeAudioData(await audio.arrayBuffer()).finally(() => void context.close());
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * RATE), RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);

  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const ascii = (at: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i)); };
  ascii(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); ascii(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  ascii(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return { wav: new Uint8Array(view.buffer), seconds: decoded.duration };
}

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
  try { window.localStorage.removeItem(CLIP_KEY); } catch { /* nothing was stored */ }
}
