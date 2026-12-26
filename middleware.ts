import { NextResponse, type NextRequest } from "next/server";

export const config = { matcher: "/api/:path*" };

// Requests allowed per visitor in each window. Every one of these spends Sarvam credits.
const WINDOW_MS = 10 * 60 * 1000;
const LIMITS: Record<string, number> = { parse: 15, translate: 400, tts: 200, voice: 120, talk: 12, coach: 6, recall: 20 };
const DEFAULT_LIMIT = 80;

// Counts live in this server instance's memory. That stops one visitor draining the
// credits, but is not a hard cap: several instances each keep their own count.
const hits = new Map<string, { count: number; resetAt: number }>();

export function middleware(request: NextRequest) {
  const route = request.nextUrl.pathname.split("/")[2] ?? "";
  // Asking whether a feature is switched on costs nothing.
  if (request.method === "GET" && /^\/api\/(talk|coach)\/?$/.test(request.nextUrl.pathname)) return NextResponse.next();

  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.resetAt < now) hits.delete(k);

  const visitor = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const id = `${route}:${visitor}`;
  const seen = hits.get(id);
  const entry = seen && seen.resetAt > now ? seen : { count: 0, resetAt: now + WINDOW_MS };
  entry.count++;
  hits.set(id, entry);
  if (entry.count <= (LIMITS[route] ?? DEFAULT_LIMIT)) return NextResponse.next();

  const seconds = Math.ceil((entry.resetAt - now) / 1000);
  return NextResponse.json(
    { error: `That’s a lot of requests at once. Try again in ${Math.ceil(seconds / 60)} minutes.` },
    { status: 429, headers: { "Retry-After": String(seconds) } },
  );
}
