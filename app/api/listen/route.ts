import { NextResponse } from "next/server";
import { ApiError, readForm, respond, sarvam } from "@/lib/sarvam";

export const runtime = "nodejs";

/** Turns a spoken question into text with Saaras. Any of the 22 languages, or English. */
export async function POST(request: Request) {
  return respond(async () => {
    const file = (await readForm(request)).get("file");
    if (!(file instanceof File) || !file.size) throw new ApiError("Nothing was recorded. Try again.", 400);

    const form = new FormData();
    form.append("file", file, file.name || "question.webm");
    form.append("model", "saaras:v4");
    form.append("mode", "transcribe");
    form.append("language_code", "unknown"); // readers may ask in English or their own language
    const { transcript } = await sarvam<{ transcript?: string }>("/speech-to-text", form, "Your question could not be heard. Try again.");
    if (!transcript?.trim()) throw new ApiError("No speech was heard. Try again, closer to the microphone.", 422);
    return NextResponse.json({ text: transcript.trim() });
  });
}
