import { NextResponse } from "next/server";

const BASE = "https://api.sarvam.ai";

/** An error whose message is safe and useful to show the reader. */
export class ApiError extends Error {
  constructor(message: string, readonly status = 500) {
    super(message);
  }
}

export function sarvamKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) throw new ApiError("SARVAM_API_KEY is not set. Add it to .env.local on the server.");
  return key;
}

function errorText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as { error?: unknown; message?: unknown; detail?: unknown; failure_reasons?: unknown };
  if (Array.isArray(p.failure_reasons) && typeof p.failure_reasons[0] === "string") return p.failure_reasons[0];
  for (const v of [p.message, p.detail, p.error]) if (typeof v === "string" && v.trim()) return v;
  return p.error && typeof p.error === "object" ? errorText(p.error) : null;
}

/** Turns a failed upstream response into an ApiError. */
export async function upstreamError(res: Response, fallback: string): Promise<ApiError> {
  if (res.status === 402) return new ApiError("Kitab has run out of Sarvam credits.", 402);
  if (res.status === 429) return new ApiError("Kitab is busy right now. Wait a minute, then try again.", 429);
  const reason = errorText(await res.json().catch(() => null));
  console.error(`Sarvam replied ${res.status}: ${reason ?? "no reason given"}`); // shows up in the Vercel logs
  return new ApiError(reason ?? fallback, res.status);
}

/** POSTs JSON or a form to a Sarvam model API and returns the parsed reply. */
export async function sarvam<T>(path: string, body: FormData | object, fallback: string): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "api-subscription-key": sarvamKey(), ...(isForm ? {} : { "Content-Type": "application/json" }) },
    body: isForm ? body : JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw await upstreamError(res, fallback);
  return (await res.json()) as T;
}

/** Runs a route and reports any failure as `{ error }`. */
export async function respond(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") throw new ApiError("The request could not be read.", 400);
  return body as Record<string, unknown>;
}

export async function readForm(request: Request): Promise<FormData> {
  return request.formData().catch(() => { throw new ApiError("The recording could not be read.", 400); });
}

export function textField(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
