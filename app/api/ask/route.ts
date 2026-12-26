import { NextResponse } from "next/server";

export const runtime = "nodejs";

const CHAT_URL = "https://api.sarvam.ai/v1/chat/completions";
const MODEL = "sarvam-105b";

type AskRequest = { pageText?: unknown; question?: unknown; language?: unknown };
type ChatResponse = {
  choices?: { message?: { content?: string | null } }[];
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
  const p = payload as ChatResponse;
  if (typeof p.message === "string" && p.message.trim()) return p.message;
  if (typeof p.detail === "string" && p.detail.trim()) return p.detail;
  if (typeof p.error === "string" && p.error.trim()) return p.error;
  if (p.error && typeof p.error === "object") {
    const e = p.error as { message?: string };
    if (typeof e.message === "string" && e.message.trim()) return e.message;
  }
  return fallback;
}

export async function POST(request: Request): Promise<NextResponse<{ answer: string } | { error: string }>> {
  const apiKey = getApiKey();
  if (!apiKey) return NextResponse.json({ error: "SARVAM_API_KEY is not set. Add it to .env.local on the server." }, { status: 500 });

  let body: AskRequest;
  try {
    body = (await request.json()) as AskRequest;
  } catch {
    return NextResponse.json({ error: "The request body could not be read." }, { status: 400 });
  }

  const pageText = typeof body.pageText === "string" ? body.pageText.trim() : "";
  const question = typeof body.question === "string" ? body.question.trim() : "";
  const language = typeof body.language === "string" && body.language.trim() ? body.language.trim().slice(0, 40) : "English";
  if (!pageText) return NextResponse.json({ error: "No page text to answer from. Read a page first." }, { status: 400 });
  if (!question) return NextResponse.json({ error: "Please enter a question." }, { status: 400 });

  try {
    const response = await fetch(CHAT_URL, {
      method: "POST",
      headers: { "api-subscription-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: `You answer questions about a book page. Use only the page text given to you. If the page does not contain the answer, say so plainly. Keep the answer clear and short. Answer in simple ${language}, whatever language the question is in.` },
          { role: "user", content: `Page text:\n${pageText}\n\nQuestion: ${question}` },
        ],
        temperature: 0.2,
        max_tokens: 800,
        reasoning_effort: null, // thinking is on by default and would use up max_tokens
      }),
      cache: "no-store",
    });

    const payload = (await response.json().catch(() => null)) as ChatResponse | null;
    if (!response.ok) return NextResponse.json({ error: readError(payload, "Sarvam could not answer this question.") }, { status: response.status });

    const answer = payload?.choices?.[0]?.message?.content?.trim();
    if (!answer) return NextResponse.json({ error: "Sarvam returned no answer." }, { status: 502 });
    return NextResponse.json({ answer });
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : "Something went wrong while answering.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
