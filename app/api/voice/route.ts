import { ApiError, readForm, respond, sarvam, textField } from "@/lib/sarvam";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_CLIP_BYTES = 1_000_000; // 15 seconds of 16 kHz mono WAV is about 480 KB

/**
 * Reads text aloud in the voice from a short clip, with Instant Voice Cloning.
 * The clip comes from the reader's device each time and is never saved as a voice.
 */
export async function POST(request: Request) {
  return respond(async () => {
    const body = await readForm(request);
    const clip = body.get("voice");
    const text = textField(body.get("text"), 5000);
    const languageCode = textField(body.get("languageCode"), 10);
    if (!(clip instanceof File) || !clip.size) throw new ApiError("Record a voice first.", 400);
    if (clip.size > MAX_CLIP_BYTES) throw new ApiError("That recording is too long. Keep it under 15 seconds.", 400);
    if (!text) throw new ApiError("There is no text to read aloud.", 400);
    if (text.length > 1000) throw new ApiError("This line is too long for a recorded voice. Switch to Kitab’s voice to hear it.", 400);

    const form = new FormData();
    form.append("ref_audio", new File([clip], "voice.wav", { type: "audio/wav" }));
    form.append("text", text);
    form.append("language_code", languageCode);
    form.append("output_audio_codec", "wav");
    const { audio_b64 } = await sarvam<{ audio_b64?: string }>("/voices/clone", form, "The recorded voice could not read this. Try again.");
    if (!audio_b64) throw new ApiError("The audio came back empty. Try again.", 502);
    return new Response(new Uint8Array(Buffer.from(audio_b64, "base64")), {
      headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
    });
  });
}
