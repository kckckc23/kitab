import { NextResponse } from "next/server";
import { ApiError, respond, sarvamKey, upstreamError } from "@/lib/sarvam";
import { talkAgent } from "@/lib/talk-agent";

export const runtime = "nodejs";

/**
 * The Voice Agents SDK asks here for its single-use connection URL, so the API key
 * stays on the server. Only Kitab's own agent can be reached.
 */
export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  return respond(async () => {
    const agent = talkAgent();
    const path = (await params).path.join("/");
    if (!agent || path !== `orgs/${agent.org}/workspaces/${agent.workspace}/apps/${agent.app}/url`) {
      throw new ApiError("Conversations are not set up yet.", 404);
    }
    const key = process.env.SARVAM_VOICE_API_KEY?.trim() || sarvamKey();
    const res = await fetch(`https://apps.sarvam.ai/api/app-runtime/${path}${new URL(request.url).search}`, {
      headers: { "X-API-Key": key },
      cache: "no-store",
    });
    if (!res.ok) throw await upstreamError(res, "The conversation could not start. Try again.");
    return NextResponse.json(await res.json(), { headers: { "Cache-Control": "no-store" } });
  });
}
