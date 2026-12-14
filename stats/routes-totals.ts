// `GET /totals`: the document the daily job wrote (totals-job.ts), as it is. The app reads it on a tap. It holds no device or account count: the owner reads those with `pnpm stats counts`.
import type { Env } from "./env.ts";
import { BASE_HEADERS, fail } from "./http.ts";
import { readTotals } from "./store.ts";

export async function getTotals(env: Env): Promise<Response> {
  const body = await readTotals(env.DB);
  if (body === null) return fail(503, "not_ready", "The totals are not made yet");
  return new Response(body, { status: 200, headers: { ...BASE_HEADERS, "content-type": "application/json" } });
}
