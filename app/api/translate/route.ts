import { NextResponse } from "next/server";

export const runtime = "nodejs";

const TRANSLATE_URL = "https://api.sarvam.ai/translate";
const MAYURA_LANGS = new Set([
  "bn-IN", "en-IN", "gu-IN", "hi-IN", "kn-IN", "ml-IN", "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN",
]);

type TranslateRequest = { text?: unknown; targetLanguage?: unknown; sourceLanguage?: unknown };
type TranslateApiResponse = {
  translated_text?: string;
  source_language_code?: string;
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
  const p = payload as TranslateApiResponse;
  if (typeof p.message === "string" && p.message.trim()) return p.message;
  if (typeof p.detail === "string" && p.detail.trim()) return p.detail;
  if (typeof p.error === "string" && p.error.trim()) return p.error;
  if (p.error && typeof p.error === "object") {
    const e = p.error as { message?: string };
    if (typeof e.message === "string" && e.message.trim()) return e.message;
  }
  return fallback;
}

const SCRIPTS: [RegExp, string][] = [
  [/\p{Script=Devanagari}/gu, "hi-IN"], [/\p{Script=Bengali}/gu, "bn-IN"], [/\p{Script=Tamil}/gu, "ta-IN"],
  [/\p{Script=Telugu}/gu, "te-IN"], [/\p{Script=Kannada}/gu, "kn-IN"], [/\p{Script=Malayalam}/gu, "ml-IN"],
  [/\p{Script=Gujarati}/gu, "gu-IN"], [/\p{Script=Gurmukhi}/gu, "pa-IN"], [/\p{Script=Oriya}/gu, "od-IN"],
  [/\p{Script=Arabic}/gu, "ur-IN"], [/\p{Script=Ol_Chiki}/gu, "sat-IN"],
];

/** Picks the page's language from the script most of it is written in. */
function guessSource(text: string): string {
  let best = "en-IN";
  let most = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  for (const [script, code] of SCRIPTS) {
    const count = text.match(script)?.length ?? 0;
    if (count > most) [best, most] = [code, count];
  }
  return best;
}

export async function POST(request: Request): Promise<NextResponse<{ translatedText: string; engine: string } | { error: string }>> {
  const apiKey = getApiKey();
  if (!apiKey) return NextResponse.json({ error: "SARVAM_API_KEY is not set. Add it to .env.local on the server." }, { status: 500 });

  let body: TranslateRequest;
  try {
    body = (await request.json()) as TranslateRequest;
  } catch {
    return NextResponse.json({ error: "The request body could not be read." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  const target = typeof body.targetLanguage === "string" ? body.targetLanguage.trim() : "";
  const source = typeof body.sourceLanguage === "string" && body.sourceLanguage.trim() ? body.sourceLanguage.trim() : "auto";
  if (!text) return NextResponse.json({ error: "No text to translate." }, { status: 400 });
  if (!target) return NextResponse.json({ error: "Please choose a target language." }, { status: 400 });

  const useMayura = MAYURA_LANGS.has(target);
  const model = useMayura ? "mayura:v1" : "sarvam-translate:v1";
  const engine = useMayura ? "Mayura" : "Sarvam-Translate";
  // Only Mayura detects the source language itself; Sarvam-Translate has to be told.
  const sourceLanguage = source === "auto" && !useMayura ? guessSource(text) : source;

  try {
    const response = await fetch(TRANSLATE_URL, {
      method: "POST",
      headers: { "api-subscription-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        input: text.slice(0, useMayura ? 1000 : 2000),
        source_language_code: sourceLanguage,
        target_language_code: target,
        model,
        mode: "formal",
      }),
      cache: "no-store",
    });

    const payload = (await response.json().catch(() => null)) as TranslateApiResponse | null;
    if (!response.ok) {
      return NextResponse.json({ error: readError(payload, "Sarvam could not translate this text.") }, { status: response.status });
    }

    const translatedText = typeof payload?.translated_text === "string" ? payload.translated_text.trim() : "";
    if (!translatedText) return NextResponse.json({ error: "Sarvam returned no translation." }, { status: 502 });

    return NextResponse.json({ translatedText, engine });
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : "Something went wrong while translating.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
