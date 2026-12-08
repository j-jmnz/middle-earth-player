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

/** The JSON body of a request, or null when it is missing, too long for a small request or not an object. */
export async function readObject(request: Request, limit = 4096): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length === 0 || text.length > limit) return null;
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
