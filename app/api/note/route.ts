import { NextResponse } from "next/server";

export const runtime = "nodejs";

const DICTATE_URL = "https://api.sarvam.ai/v2/dictate";

type DictateResponse = {
  text?: string;
  transcript?: string;
  degraded?: string | null;
  error?: { message?: string; code?: string } | string;
  message?: string;
  detail?: string;
};

function getApiKey(): string | null {
  const key = process.env.SARVAM_API_KEY;
  return key && key.trim() ? key.trim() : null;
}

function readError(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;
  const p = payload as DictateResponse;
  if (typeof p.message === "string" && p.message.trim()) return p.message;
  if (typeof p.detail === "string" && p.detail.trim()) return p.detail;
  if (typeof p.error === "string" && p.error.trim()) return p.error;
  if (p.error && typeof p.error === "object") {
    const e = p.error as { message?: string };
    if (typeof e.message === "string" && e.message.trim()) return e.message;
  }
  return fallback;
}

export async function POST(request: Request): Promise<NextResponse<{ text: string } | { error: string }>> {
  const apiKey = getApiKey();
  if (!apiKey) return NextResponse.json({ error: "SARVAM_API_KEY is not set. Add it to .env.local on the server." }, { status: 500 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "The audio upload could not be read." }, { status: 400 });
  }

  const fileValue = formData.get("file");
  if (!(fileValue instanceof File) || fileValue.size === 0) {
    return NextResponse.json({ error: "No audio was recorded. Hold the note button and speak." }, { status: 400 });
  }

  const languageCode = formData.get("languageCode");
  const outbound = new FormData();
  outbound.append("file", fileValue, fileValue.name || "note.webm");
  outbound.append("mode", "codemix");
  if (typeof languageCode === "string" && languageCode.trim()) {
    // Dictate uses or-IN for Odia (text/parse use od-IN).
    const code = languageCode.trim() === "od-IN" ? "or-IN" : languageCode.trim();
    outbound.append("language_code", code);
  }

  try {
    const response = await fetch(DICTATE_URL, {
      method: "POST",
      headers: { "api-subscription-key": apiKey },
      body: outbound,
      cache: "no-store",
    });

    const payload = (await response.json().catch(() => null)) as DictateResponse | null;
    if (!response.ok) {
      return NextResponse.json({ error: readError(payload, "Sarvam could not transcribe this note.") }, { status: response.status });
    }

    const text = typeof payload?.text === "string" ? payload.text.trim() : "";
    if (!text) {
      return NextResponse.json({ error: "No speech was heard. Try recording again." }, { status: 502 });
    }

    return NextResponse.json({ text });
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : "Something went wrong while saving the note.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
