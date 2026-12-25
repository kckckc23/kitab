import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const TTS_URL = "https://api.sarvam.ai/text-to-speech";
const MAX = 2500;
const SPEAKER: Record<string, string> = {
  "gu-IN": "pooja_gu_conversational",
  "hi-IN": "ritu_hi_conversation",
  "ta-IN": "gokul_ta_narration",
  "bn-IN": "roopa_bn_conversational",
  "mr-IN": "ishita_mr_conversational",
  "te-IN": "kavitha_te_conversation",
  "kn-IN": "chaitra_kn_conversation",
  "ml-IN": "anagha_ml_companion",
  "pa-IN": "anand_pa_conversation",
  "od-IN": "rashmita_or_companion",
  "en-IN": "simran_en_conversation",
};

type Body = { text?: unknown; languageCode?: unknown };
type TtsRes = { audios?: string[]; error?: { message?: string } | string; message?: string; detail?: string };

function key(): string | null { const k = process.env.SARVAM_API_KEY; return k?.trim() || null; }
function err(p: unknown, fb: string): string {
  if (!p || typeof p !== "object") return fb;
  const r = p as TtsRes;
  if (typeof r.message === "string" && r.message.trim()) return r.message;
  if (typeof r.detail === "string" && r.detail.trim()) return r.detail;
  if (typeof r.error === "string" && r.error.trim()) return r.error;
  if (r.error && typeof r.error === "object" && typeof r.error.message === "string" && r.error.message.trim()) return r.error.message;
  return fb;
}

export async function POST(req: Request): Promise<NextResponse> {
  const apiKey = key();
  if (!apiKey) return NextResponse.json({ error: "SARVAM_API_KEY is not set. Add it to .env.local on the server." }, { status: 500 });
  let body: Body;
  try { body = (await req.json()) as Body; } catch { return NextResponse.json({ error: "The request body could not be read." }, { status: 400 }); }
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const languageCode = typeof body.languageCode === "string" ? body.languageCode.trim() : "";
  if (!text) return NextResponse.json({ error: "No text to read. Read a page first." }, { status: 400 });
  if (text.length > MAX) return NextResponse.json({ error: `Text is too long (${text.length}/${MAX} chars).` }, { status: 400 });
  const speaker = SPEAKER[languageCode];
  if (!speaker) return NextResponse.json({ error: "Audio is not available for this language yet. Try Hindi, Bengali, Tamil, Marathi, or Gujarati." }, { status: 400 });

  try {
    const res = await fetch(TTS_URL, {
      method: "POST",
      headers: { "api-subscription-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ text, language_code: languageCode, speaker, model: "bulbul:v4-flash" }),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as TtsRes | null;
    if (!res.ok) return NextResponse.json({ error: err(payload, "Sarvam could not generate audio for this text.") }, { status: res.status });
    const b64 = payload?.audios?.[0];
    if (typeof b64 !== "string" || !b64) return NextResponse.json({ error: "Sarvam returned no audio for this text." }, { status: 502 });
    const audio = Buffer.from(b64, "base64");
    if (!audio.length) return NextResponse.json({ error: "Sarvam returned empty audio for this text." }, { status: 502 });
    return new NextResponse(audio, { status: 200, headers: { "Content-Type": "audio/wav", "Content-Length": String(audio.length), "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error && e.message ? e.message : "Something went wrong while generating audio." }, { status: 500 });
  }
}
