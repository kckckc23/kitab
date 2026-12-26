/** Calls to Kitab's own routes from the browser. */

export const messageOf = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

async function failure(res: Response, fallback: string): Promise<Error> {
  const payload = (await res.json().catch(() => null)) as { error?: unknown } | null;
  if (!payload && res.status === 413) return new Error("That was too big to send. Try a smaller photo or a shorter recording.");
  if (!payload && res.status === 504) return new Error("That took too long. Try again.");
  return new Error(typeof payload?.error === "string" && payload.error.trim() ? payload.error : fallback);
}

function send(url: string, body: FormData | object) {
  return body instanceof FormData
    ? fetch(url, { method: "POST", body })
    : fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

export async function post<T>(url: string, body: FormData | object, fallback: string): Promise<T> {
  const res = await send(url, body);
  if (!res.ok) throw await failure(res, fallback);
  return (await res.json()) as T;
}

/** For routes that reply with audio. Returns an object URL the caller must revoke. */
export async function postForAudio(url: string, body: FormData | object, fallback: string): Promise<string> {
  const res = await send(url, body);
  if (!res.ok) throw await failure(res, fallback);
  return URL.createObjectURL(await res.blob());
}
