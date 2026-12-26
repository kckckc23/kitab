import { NextResponse } from "next/server";
import { talkAgent } from "@/lib/talk-agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Tells the reader whether to offer a conversation, and with which agent. */
export function GET() {
  return NextResponse.json({ agent: talkAgent() });
}
