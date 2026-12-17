// Answers: JSON with a stable error shape and the redirect back to a client (the pages are pages.ts). Every answer is `no-store`: nothing here is for a cache.
export const BASE = { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" };

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...BASE, "content-type": "application/json" } });
}

export type ErrorCode = "bad_request" | "unauthorized" | "forbidden" | "not_found" | "method_not_allowed" | "conflict" | "too_large" | "not_a_backup" | "rate_limited" | "unavailable" | "not_ready" | "no_name" | "name_taken" | "name_too_soon" | "room_limit" | "table_full" | "no_spectators" | "no_discord" | "cannot_remind" | "remind_too_soon" | "dms_closed" | "banned" | "internal";

/** `{ error: <code>, message }`: the code is what a client reads, the message is for a person reading a log. */
export function fail(status: number, error: ErrorCode, message: string, extra?: Record<string, unknown>): Response {
  return json({ error, message, ...extra }, status);
}

/** A redirect to a fixed address of this server's own choosing. No secret and no token is ever in `to`. `303` answers a form's POST with a GET. */
export function redirect(to: string, status: 302 | 303 = 302): Response {
  return new Response(null, { status, headers: { ...BASE, location: to } });
}

/** The declared length of a request's body, or null when the header is missing or is not a count. */
export function declaredLength(request: Request): number | null {
  const header = request.headers.get("content-length");
  if (header === null || !/^\d{1,15}$/.test(header)) return null;
  return Number(header);
}

/** The most a body's buffer holds before a byte has arrived to fill it. */
const FIRST_BUFFER = 1024 * 1024;

/**
 * The body of a request when it is at most `limit` bytes, or null when it is longer. A declared length over the limit is refused before a byte is read, and the stream is read with the cap,
 * so a body that lies stops at it. Each chunk is copied into one buffer that starts at the declared length or 1 MiB, whichever is smaller, and doubles up to the limit, so a large body is in
 * memory about once (not as chunks and again as a joined copy) and a request that declares a large length and sends little holds little; a body that ends short gives the bytes that came.
 */
export async function readCapped(request: Request, limit: number): Promise<Uint8Array | null> {
  const declared = declaredLength(request);
  if (declared !== null && declared > limit) return null;
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const room = Math.max(1, Math.min(declared ?? 4096, limit, FIRST_BUFFER));
  let bytes = new Uint8Array(room);
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (total + value.byteLength > limit) {
      await reader.cancel();
      return null;
    }
    if (total + value.byteLength > bytes.byteLength) {
      // The buffer doubles, up to the limit.
      const grown = new Uint8Array(Math.min(limit, Math.max(bytes.byteLength * 2, total + value.byteLength)));
      grown.set(bytes.subarray(0, total));
      bytes = grown;
    }
    bytes.set(value, total);
    total += value.byteLength;
  }
  return total === bytes.byteLength ? bytes : bytes.subarray(0, total);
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
