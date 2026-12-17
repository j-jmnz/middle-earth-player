// Answers: JSON with a stable error shape. Every answer is `no-store` but a ready `GET /totals`, which may be reused for an hour (routes-totals.ts). No header of a request is read for anything but its origin, its
// length and, on `/totals`, `If-None-Match`; none is stored.
export const BASE_HEADERS = { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" };

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...BASE_HEADERS, "content-type": "application/json" } });
}

export type ErrorCode = "bad_request" | "forbidden" | "not_found" | "method_not_allowed" | "too_large" | "not_ready" | "internal";

/** `{ error: <code>, message }`: the code is what a client reads, the message is for a person reading a log. */
export function fail(status: number, error: ErrorCode, message: string): Response {
  return json({ error, message }, status);
}

/** The declared length of a request's body, or null when the header is missing or is not a count. */
function declaredLength(request: Request): number | null {
  const header = request.headers.get("content-length");
  return header !== null && /^\d{1,15}$/.test(header) ? Number(header) : null;
}

/** The JSON of a request when its body is at most `limit` bytes, `"too_large"` when it is longer, or null when it is not JSON. A body that lies about its length stops at the limit. */
export async function readJson(request: Request, limit: number): Promise<unknown | "too_large" | null> {
  const declared = declaredLength(request);
  if (declared !== null && declared > limit) return "too_large";
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      return "too_large";
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return null;
  }
}
