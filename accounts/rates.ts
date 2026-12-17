// The request rate limit: a count for each account and kind of request in a window of time, in D1. It holds no address and no token.
import type { D1Db } from "./env.ts";
import { RATES, type RateKind } from "./limits.ts";

export interface RateAnswer {
  ok: boolean;
  /** Seconds until the window ends, for `Retry-After`. */
  retryAfter: number;
}

/** Counts one request of `kind` for the account and says whether it is within the limit. A refused request is counted too, so asking again does not get through. */
export async function countRequest(db: D1Db, accountId: string, kind: RateKind, now: number): Promise<RateAnswer> {
  const { max, windowMs } = RATES[kind];
  const slot = Math.floor(now / windowMs);
  const key = `${accountId}:${kind}`;
  const row = await db.prepare("INSERT INTO rates (key, slot, ends_at, count) VALUES (?, ?, ?, 1) ON CONFLICT (key, slot) DO UPDATE SET count = count + 1 RETURNING count").bind(key, slot, (slot + 1) * windowMs).first<{ count: number }>();
  return { ok: (row?.count ?? 1) <= max, retryAfter: Math.max(1, Math.ceil(((slot + 1) * windowMs - now) / 1000)) };
}

/** Removes the counts of windows that have ended. */
export async function purgeRates(db: D1Db, now: number): Promise<void> {
  await db.prepare("DELETE FROM rates WHERE ends_at <= ?").bind(now).run();
}

/** The count of `kind` in the account's current window, with nothing added: for a limit that another call feeds (the room server reports wrong codes) and this one only reads. */
export async function readCount(db: D1Db, accountId: string, kind: RateKind, now: number): Promise<RateAnswer> {
  const { max, windowMs } = RATES[kind];
  const slot = Math.floor(now / windowMs);
  const row = await db.prepare("SELECT count FROM rates WHERE key = ? AND slot = ?").bind(`${accountId}:${kind}`, slot).first<{ count: number }>();
  return { ok: (row?.count ?? 0) < max, retryAfter: Math.max(1, Math.ceil(((slot + 1) * windowMs - now) / 1000)) };
}
