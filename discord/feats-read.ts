// The bot's one read of the account server (docs/discord-issues.md, The /feats command): the feats of the Discord id Discord gave the bot for the member who ran the command. The member never names an id and
// never calls the account server; the shared key (`ACCOUNTS_READ_KEY`) is the bot's alone. The answer is checked for its shape before the bot shows any of it.
import type { Env } from "./env.ts";
import type { AccountFeats } from "./feats-view.ts";

export type ReadOutcome =
  | { kind: "linked"; account: AccountFeats }
  | { kind: "unlinked" }
  /** A public copy asked more often than the account's rate allows (accounts/limits.ts, `RATES.share`). */
  | { kind: "limited"; retryAfter: number }
  /** The account server has no key for this read (503), or the bot's key is not the server's (401): the keys are not set up (docs/discord-issues.md, Connect `/feats` to the account server). */
  | { kind: "unset" }
  /** The address or the key is not set, or the server did not answer as the account server does. */
  | { kind: "unavailable" };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
/** The `{ id, <date> }` rows of a list as `{ id, at }`, or null when the list is not that shape. */
function datedRows(value: unknown, date: string): { id: string; at: number }[] | null {
  if (!Array.isArray(value)) return null;
  const rows: { id: string; at: number }[] = [];
  for (const item of value as unknown[]) {
    const at = isRecord(item) ? item[date] : undefined;
    if (!isRecord(item) || typeof item["id"] !== "string" || typeof at !== "number") return null;
    rows.push({ id: item["id"], at });
  }
  return rows;
}

/** Reads the account linked to `discordId`. `share` says the read is for a public copy, which the account server counts. */
export async function readAccount(env: Env, discordId: string, share: boolean): Promise<ReadOutcome> {
  if (!env.ACCOUNTS_URL || !env.ACCOUNTS_READ_KEY) return { kind: "unavailable" };
  try {
    const response = await fetch(new URL("/bot/feats", env.ACCOUNTS_URL), {
      method: "POST",
      headers: { authorization: `Bearer ${env.ACCOUNTS_READ_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ discordId, ...(share ? { share: true } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 503 || response.status === 401) {
      console.error(`The account server refused the read with ${response.status}: set FEATS_READ_KEY there to the value of ACCOUNTS_READ_KEY here`);
      return { kind: "unset" };
    }
    if (!response.ok) return { kind: "unavailable" };
    const body: unknown = await response.json();
    if (!isRecord(body)) return { kind: "unavailable" };
    if (body["linked"] === false) return { kind: "unlinked" };
    if (body["linked"] !== true) return { kind: "unavailable" };
    const limited = body["limited"];
    if (isRecord(limited)) return { kind: "limited", retryAfter: typeof limited["retryAfter"] === "number" ? limited["retryAfter"] : 3600 };
    const feats = datedRows(body["feats"], "earnedAt");
    const printed = datedRows(body["printed"], "tickedAt");
    const lastUpload = body["lastUpload"];
    if (!feats || !printed || !(lastUpload === null || typeof lastUpload === "number")) return { kind: "unavailable" };
    return { kind: "linked", account: { feats: feats.map((row) => ({ id: row.id, earnedAt: row.at })), printed: printed.map((row) => ({ id: row.id, tickedAt: row.at })), lastUpload } };
  } catch (error) {
    console.error("Reading the account failed", error);
    return { kind: "unavailable" };
  }
}
