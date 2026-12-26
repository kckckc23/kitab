import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 120; // polling below can take about 90 seconds

const BASE = "https://api.sarvam.ai";
const CREATE = `${BASE}/doc-ai/v1/job/parse`;
const TERMINAL = new Set(["completed", "partially_completed", "failed", "rejected"]);

type CreateRes = { job_id?: string; status?: string; error?: unknown; message?: string; detail?: string };
type DocErr = { error?: { message?: string } | string; message?: string; detail?: string };
type StatusRes = DocErr & { status?: string; documents?: { error?: { message?: string } }[] };
type Block = { text?: string; reading_order?: number };
type Page = { page_num?: number; blocks?: Block[] };
type ResultsRes = DocErr & { documents?: { pages?: Page[] }[] };
type Ok = { text: string; status: string };
type Err = { error: string };

function key(): string | null { const k = process.env.SARVAM_API_KEY; return k?.trim() || null; }
function msg(p: unknown, fb: string): string {
  if (!p || typeof p !== "object") return fb;
  const r = p as DocErr;
  if (typeof r.message === "string" && r.message.trim()) return r.message;
  if (typeof r.detail === "string" && r.detail.trim()) return r.detail;
  if (typeof r.error === "string" && r.error.trim()) return r.error;
  if (r.error && typeof r.error === "object" && typeof r.error.message === "string" && r.error.message.trim()) return r.error.message;
  return fb;
}
async function json<T>(res: Response): Promise<T | null> { try { return (await res.json()) as T; } catch { return null; } }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function extract(res: ResultsRes): string {
  const parts: string[] = [];
  for (const doc of res.documents ?? []) {
    for (const page of [...(doc.pages ?? [])].sort((a, b) => (a.page_num ?? 0) - (b.page_num ?? 0))) {
      for (const block of [...(page.blocks ?? [])].sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0))) {
        const t = typeof block.text === "string" ? block.text.trim() : "";
        if (t) parts.push(t);
      }
    }
  }
  return parts.join("\n\n").trim();
}

export async function POST(request: Request): Promise<NextResponse<Ok | Err>> {
  const apiKey = key();
  if (!apiKey) return NextResponse.json({ error: "SARVAM_API_KEY is not set. Add it to .env.local on the server." }, { status: 500 });

  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "The upload could not be read. Please try again." }, { status: 400 }); }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Please choose a page photo to read." }, { status: 400 });

  try {
    const out = new FormData();
    out.append("file", file, file.name || "page.jpg");
    out.append("output_format", "md");

    const createRes = await fetch(CREATE, { method: "POST", headers: { "api-subscription-key": apiKey }, body: out, cache: "no-store" });
    const created = await json<CreateRes>(createRes);
    if (!createRes.ok) return NextResponse.json({ error: msg(created, "Sarvam could not start reading this page.") }, { status: createRes.status });
    const jobId = created?.job_id;
    if (!jobId) return NextResponse.json({ error: "Sarvam did not return a job id for this page." }, { status: 502 });

    let status = created?.status ?? "pending";
    for (let i = 0; i < 45; i++) {
      const sr = await fetch(`${BASE}/doc-ai/v1/job/${encodeURIComponent(jobId)}/status`, { headers: { "api-subscription-key": apiKey }, cache: "no-store" });
      const sp = await json<StatusRes>(sr);
      if (!sr.ok) return NextResponse.json({ error: msg(sp, "Sarvam could not check the page status.") }, { status: sr.status });
      status = sp?.status ?? status;
      if (TERMINAL.has(status)) {
        if (status !== "completed" && status !== "partially_completed") {
          const docErr = sp?.documents?.find((d) => d.error?.message)?.error?.message;
          return NextResponse.json({ error: docErr || (typeof sp?.error === "object" && sp.error?.message) || `Reading failed (${status}).` }, { status: 502 });
        }
        const rr = await fetch(`${BASE}/doc-ai/v1/job/${encodeURIComponent(jobId)}/results`, { headers: { "api-subscription-key": apiKey }, cache: "no-store" });
        const rp = await json<ResultsRes>(rr);
        if (!rr.ok) return NextResponse.json({ error: msg(rp, "Sarvam could not return the page text.") }, { status: rr.status });
        const text = rp ? extract(rp) : "";
        if (!text) return NextResponse.json({ error: "No readable text was found on this page. Try a clearer photo." }, { status: 502 });
        return NextResponse.json({ text, status });
      }
      await sleep(2000);
    }
    return NextResponse.json({ error: `Reading is taking too long (last status: ${status}). Please try again.` }, { status: 504 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error && e.message ? e.message : "Something went wrong while reading the page." }, { status: 500 });
  }
}
