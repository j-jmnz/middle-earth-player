// Chat rules, reports and bans in D1 (migrations/0012_chat.sql; docs/online-chat-duties.md). The room reads the lines of a report from its own buffer and hands them on (rooms/chat.ts); this file keeps the report, the
// time a player accepted the rules and the bans. A ban is a keyed hash of the provider and the provider's id, so it holds after the account is deleted.
import type { BanNotice, ChatReportOut } from "./chat-types.ts";
import type { D1Db } from "./env.ts";
import { base64url } from "./encode.ts";
import { BAN_KEEP_MS, CHAT_REPORT_KEEP_MS } from "./limits.ts";
import { accountOfPublicId } from "./store-profiles.ts";

/** The keyed hash of an identity: HMAC-SHA256 under the server's key, base64url. The key never leaves the Worker, so a stolen table names no provider id. */
export async function banHash(key: string, provider: string, providerId: string): Promise<string> {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", material, new TextEncoder().encode(`${provider}:${providerId}`))));
}

/** The hashes of every identity an account signs in with. */
export async function hashesOf(db: D1Db, key: string, accountId: string): Promise<string[]> {
  const rows = await db.prepare("SELECT provider, provider_id FROM identities WHERE account_id = ?").bind(accountId).all<{ provider: string; provider_id: string }>();
  return Promise.all(rows.results.map((row) => banHash(key, row.provider, row.provider_id)));
}

/** Keeps the time the account accepted the chat rules. A second accept keeps the first time. */
export async function acceptRules(db: D1Db, accountId: string, now: number): Promise<void> {
  await db.prepare("UPDATE profiles SET chat_rules_at = ? WHERE account_id = ? AND chat_rules_at IS NULL").bind(now, accountId).run();
}

export async function rulesAccepted(db: D1Db, accountId: string): Promise<boolean> {
  const row = await db.prepare("SELECT chat_rules_at FROM profiles WHERE account_id = ?").bind(accountId).first<{ chat_rules_at: number | null }>();
  return row?.chat_rules_at != null;
}

interface BanRow {
  scope: "chat" | "play";
  reason: string;
  text: string;
  until: number | null;
}

/** The ban that runs now for an account, if any: of the scope asked (a ban from online play closes the chat too), or of either; the one that ends last, and one with no end before any. */
export async function activeBan(db: D1Db, key: string | undefined, accountId: string, now: number, scope?: "chat" | "play"): Promise<BanNotice | null> {
  if (!key) return null;
  let best: BanRow | null = null;
  const later = (row: BanRow, than: BanRow): boolean => than.until !== null && (row.until === null || row.until > than.until);
  for (const hash of await hashesOf(db, key, accountId)) {
    const rows = await db.prepare("SELECT scope, reason, text, until FROM bans WHERE key_hash = ? AND (until IS NULL OR until > ?)").bind(hash, now).all<BanRow>();
    for (const row of rows.results) {
      if (scope === "play" && row.scope !== "play") continue;
      if (best === null || later(row, best)) best = row;
    }
  }
  return best ? { scope: best.scope, reason: best.reason as BanNotice["reason"], text: best.text, until: best.until } : null;
}

export interface BanInput {
  scope: "chat" | "play";
  reason: string;
  text: string;
  /** The end time, or null for a ban with no end. */
  until: number | null;
  reportId: number | null;
}

/** Bans the account of a public id: one row for each of its identities. False for an id that no account holds. */
export async function addBan(db: D1Db, key: string, publicId: string, input: BanInput, now: number): Promise<boolean> {
  const accountId = await accountOfPublicId(db, publicId);
  if (!accountId) return false;
  const hashes = await hashesOf(db, key, accountId);
  if (hashes.length === 0) return false;
  await db.batch(hashes.map((hash) => db.prepare("INSERT INTO bans (key_hash, scope, reason, text, until, created_at, report_id) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(hash, input.scope, input.reason, input.text, input.until, now, input.reportId)));
  return true;
}

/** Lifts the bans of the account of a public id that run now (of one scope, or both): they end at `now`. The number of rows ended. */
export async function liftBans(db: D1Db, key: string, publicId: string, scope: "chat" | "play" | null, now: number): Promise<number> {
  const accountId = await accountOfPublicId(db, publicId);
  if (!accountId) return 0;
  let ended = 0;
  for (const hash of await hashesOf(db, key, accountId)) {
    const done = await db.prepare("UPDATE bans SET until = ? WHERE key_hash = ? AND (until IS NULL OR until > ?) AND (? IS NULL OR scope = ?)").bind(now, hash, now, scope, scope).run();
    ended += done.meta.changes;
  }
  return ended;
}

/** Stores a report the room handed on. `reporterId` and `reportedId` are the accounts of the two public ids; both are set at the time of the report and the account of a deleted player is cut later. */
export async function saveReport(db: D1Db, report: ChatReportOut, reporterId: string, reportedId: string | null, now: number): Promise<number> {
  const row = await db
    .prepare("INSERT INTO chat_reports (created_at, room_code, reporter_id, reported_id, reporter_public_id, reported_public_id, reason, note, lines) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id")
    .bind(now, report.room, reporterId, reportedId, report.reporter.publicId, report.reported.publicId, report.reason, report.note, JSON.stringify(report.messages))
    .first<{ id: number }>();
  if (!row) throw new Error("the report was not written");
  return row.id;
}

export async function closeReport(db: D1Db, id: number): Promise<boolean> {
  const done = await db.prepare("UPDATE chat_reports SET state = 'closed' WHERE id = ?").bind(id).run();
  return done.meta.changes > 0;
}

/** Deletes what ran out: reports past their time and bans that ended long ago, for the daily run. */
export async function purgeChat(db: D1Db, now: number): Promise<void> {
  await db.prepare("DELETE FROM chat_reports WHERE created_at <= ?").bind(now - CHAT_REPORT_KEEP_MS).run();
  await db.prepare("DELETE FROM bans WHERE until IS NOT NULL AND until <= ?").bind(now - BAN_KEEP_MS).run();
}
