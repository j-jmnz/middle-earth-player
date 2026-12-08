// Answers: JSON with a stable error shape, the redirect back to a client and the page that shows a client its claim code. Every answer is `no-store`: nothing here is for a cache.
const BASE = { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" };

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...BASE, "content-type": "application/json" } });
}

export type ErrorCode = "bad_request" | "unauthorized" | "forbidden" | "not_found" | "method_not_allowed" | "conflict" | "too_large" | "not_a_backup" | "rate_limited" | "unavailable" | "not_ready" | "internal";

/** `{ error: <code>, message }`: the code is what a client reads, the message is for a person reading a log. */
export function fail(status: number, error: ErrorCode, message: string, extra?: Record<string, unknown>): Response {
  return json({ error, message, ...extra }, status);
}

/** A redirect to a fixed address of this server's own choosing. No secret and no token is ever in `to`. */
export function redirect(to: string): Response {
  return new Response(null, { status: 302, headers: { ...BASE, location: to } });
}

/** The page the desktop app's sign-in lands on: the short claim code in two groups, to type on the Saves page. A refused sign-in (no code) says to go back. The code is from a fixed alphabet, so it needs no escaping. */
export function goBackPage(claim: string | null): Response {
  const text = claim ? `<p>Type this code on the Saves page of Middle-earth Player</p><p class="code">${claim.slice(0, 4)} ${claim.slice(4)}</p>` : "<p>Go back to Middle-earth Player</p>";
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Middle-earth Player</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111;color:#eee;font:1.25rem system-ui,sans-serif;text-align:center}.code{font:700 2.5rem ui-monospace,monospace;letter-spacing:.15em}</style></head><body><div>${text}</div></body></html>`;
  return new Response(page, { status: 200, headers: { ...BASE, "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'" } });
}

/** The declared length of a request's body, or null when the header is missing or is not a count. */
export function declaredLength(request: Request): number | null {
  const header = request.headers.get("content-length");
  if (header === null || !/^\d{1,15}$/.test(header)) return null;
  return Number(header);
}

/** The body of a request when it is at most `limit` bytes, or null when it is longer. A declared length over the limit is refused before a byte is read; a stream is read with the cap, so a body that lies stops at it. */
export async function readCapped(request: Request, limit: number): Promise<Uint8Array | null> {
  const declared = declaredLength(request);
  if (declared !== null && declared > limit) return null;
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return bytes;
}

/** The JSON body of a request, or null when it is missing, too long for a small request or not an object. */
export async function readObject(request: Request, limit = 4096): Promise<Record<string, unknown> | null> {
  const bytes = await readCapped(request, limit);
  if (!bytes || bytes.byteLength === 0) return null;
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
