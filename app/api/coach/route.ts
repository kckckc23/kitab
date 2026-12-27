import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { ApiError, readJson, respond, sarvamKey, textField, upstreamError } from "@/lib/sarvam";

export const runtime = "nodejs";
export const maxDuration = 120;

const BASE = "https://chat.sarvamclaw.sarvam.ai";
const FALLBACK = "The recap could not be written. Try again.";
const agentId = () => process.env.SARVAM_COACH_AGENT_ID?.trim();

type Reply = { output?: { role?: string; parts?: { type?: string; text?: string }[] }[] };

async function agentApi<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${sarvamKey()}`, "X-Panja-Origin": "managed_agents", "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw await upstreamError(res, FALLBACK);
  return (await res.json()) as T;
}

/** Tells the shelf whether to offer a recap. */
export function GET() {
  return NextResponse.json({ enabled: Boolean(agentId()) });
}

/** Asks the reading coach, a Sarvam Managed Agent, for a recap of recent pages and notes. */
export async function POST(request: Request) {
  return respond(async () => {
    const agent = agentId();
    if (!agent) throw new ApiError("The reading coach is not set up yet.", 404);
    const body = await readJson(request);
    const list = (v: unknown, count: number, max: number) =>
      (Array.isArray(v) ? v : []).slice(0, count).map((t) => textField(t, max)).filter(Boolean);
    const pages = list(body.pages, 7, 1500);
    const notes = list(body.notes, 20, 400);
    if (!pages.length) throw new ApiError("Remember a page first, then ask for a recap.", 400);

    const text = [
      `Write the recap in ${textField(body.language, 40) || "English"}. Write it in that language yourself, without using any tools, and reply with only the recap.`,
      ...pages.map((p, i) => `Page ${i + 1}:\n${p}`),
      notes.length ? `My notes:\n${notes.map((n) => `- ${n}`).join("\n")}` : "",
    ].filter(Boolean).join("\n\n");

    const session = await agentApi<{ id: string }>("/v1/conversations", { agentId: agent });
    const { responseId } = await agentApi<{ responseId: string }>("/v1/responses", {
      id: session.id,
      agentId: agent,
      stream: false,
      message: { id: randomUUID(), role: "user", parts: [{ type: "text", text }] },
    });

    const turn = `/v1/conversations/${encodeURIComponent(session.id)}/responses/${encodeURIComponent(responseId)}`;
    const deadline = Date.now() + 100_000;
    while ((await agentApi<{ status?: string }>(`${turn}/status`)).status === "in_progress") {
      if (Date.now() > deadline) throw new ApiError("The recap is taking too long. Try again.", 504);
      await new Promise((r) => setTimeout(r, 1500));
    }
    const reply = await agentApi<Reply>(turn);
    // The reply also holds our own message and the coach's drafts. The recap is its last text.
    const texts = (reply.output ?? []).filter((o) => o.role === "assistant").flatMap((o) => o.parts ?? []).filter((p) => p.type === "text" && p.text?.trim());
    const recap = texts.at(-1)?.text?.trim();
    if (!recap) throw new ApiError(FALLBACK, 502);
    return NextResponse.json({ recap });
  });
}
