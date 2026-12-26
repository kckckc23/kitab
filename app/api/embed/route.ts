import { NextResponse } from "next/server";
import { ApiError, readJson, respond, sarvam, textField } from "@/lib/sarvam";

export const runtime = "nodejs";

/** Turns a page or a search into a vector with EmbeddingGemma 2 on Token Factory. */
export async function POST(request: Request) {
  return respond(async () => {
    const body = await readJson(request);
    const text = textField(body.text, 8000);
    if (!text) throw new ApiError("There is no text to remember.", 400);
    // The model expects these prefixes, and searches worse without them.
    const input = body.kind === "query" ? `task: search result | query: ${text}` : `title: none | text: ${text}`;
    const { data } = await sarvam<{ data?: { embedding?: number[] }[] }>(
      "/v2/embeddings",
      { model: "embeddinggemma-2", input: [input] },
      "The search could not run. Try again.",
    );
    const vector = data?.[0]?.embedding;
    if (!Array.isArray(vector) || !vector.length) throw new ApiError("The search could not run. Try again.", 502);
    // Four decimals keep the ranking and take a third of the space on the device.
    return NextResponse.json({ vector: vector.map((n) => Math.round(n * 1e4) / 1e4) });
  });
}
