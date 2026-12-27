import { NextResponse } from "next/server";

export const runtime = "nodejs";

const PRISM_URL = "https://api.sarvam.ai/v2/systemone";
const MODEL = "sarvam-prism";
// Fair questions about a page score 0.4 to 0.95. Questions it cannot answer score under 0.05.
const YES_FROM = 0.25;

type CanAnswerRequest = { pageText?: unknown; question?: unknown };
type PrismAnswer = { type?: string; noul?: number };
type PrismResponse = {
  answers?: Record<string, PrismAnswer>;
  error?: { message?: string; code?: string } | string;
  message?: string;
  detail?: string;
};
type CanAnswerResponse = { canAnswer: boolean; confidence: number; error?: string };

function getApiKey(): string | null {
  const key = process.env.SARVAM_API_KEY;
  return key && key.trim() ? key.trim() : null;
}

function readError(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;
  const p = payload as PrismResponse;
  if (typeof p.message === "string" && p.message.trim()) return p.message;
  if (typeof p.detail === "string" && p.detail.trim()) return p.detail;
  if (typeof p.error === "string" && p.error.trim()) return p.error;
  if (p.error && typeof p.error === "object") {
    const e = p.error as { message?: string; code?: string };
    if (typeof e.message === "string" && e.message.trim()) return e.message;
  }
  return fallback;
}

export async function POST(request: Request): Promise<NextResponse<CanAnswerResponse | { error: string }>> {
  const apiKey = getApiKey();
  if (!apiKey) return NextResponse.json({ error: "SARVAM_API_KEY is not set. Add it to .env.local on the server." }, { status: 500 });

  let body: CanAnswerRequest;
  try {
    body = (await request.json()) as CanAnswerRequest;
  } catch {
    return NextResponse.json({ error: "The request body could not be read." }, { status: 400 });
  }

  const pageText = typeof body.pageText === "string" ? body.pageText.trim() : "";
  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!pageText) return NextResponse.json({ error: "No page text to check against. Read a page first." }, { status: 400 });
  if (!question) return NextResponse.json({ error: "Please enter a question." }, { status: 400 });

  try {
    const response = await fetch(PRISM_URL, {
      method: "POST",
      headers: { "api-subscription-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        state: { page_text: pageText, question },
        questions: {
          answerable: {
            type: "noul",
            instructions:
              "Is this question about the page, so that a reader could answer it from what the page says or suggests? Questions about the meaning of its words, lines and ideas count as yes. Answer no if it needs facts that the page does not give.",
          },
        },
      }),
      cache: "no-store",
    });

    const payload = (await response.json().catch(() => null)) as PrismResponse | null;
    if (!response.ok) {
      return NextResponse.json({ error: readError(payload, "Sarvam could not check this question.") }, { status: response.status });
    }

    const yesProb = payload?.answers?.answerable?.noul;
    if (typeof yesProb !== "number") {
      return NextResponse.json({ error: "Sarvam returned an unexpected answer." }, { status: 502 });
    }

    const canAnswer = yesProb >= YES_FROM;
    const confidence = canAnswer ? yesProb : 1 - yesProb;
    return NextResponse.json({ canAnswer, confidence });
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : "Something went wrong while checking the question.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
