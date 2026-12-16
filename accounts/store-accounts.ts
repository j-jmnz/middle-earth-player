// Accounts, identities, sessions and link codes in D1 (migrations/0001_accounts.sql). A session token and a link code are random and shown once; the tables keep their SHA-256 only.
import type { D1Db, D1Statement } from "./env.ts";
import { randomId, sha256hex } from "./encode.ts";
import { LINK_MS, SESSION_MS } from "./limits.ts";
import { isProvider, type Provider } from "./providers.ts";

/** The account an identity belongs to, or null. */
export async function accountOfIdentity(db: D1Db, provider: Provider, providerId: string): Promise<string | null> {
  const row = await db.prepare("SELECT account_id FROM identities WHERE provider = ? AND provider_id = ?").bind(provider, providerId).first<{ account_id: string }>();
  return row?.account_id ?? null;
}

export async function accountExists(db: D1Db, accountId: string): Promise<boolean> {
  return (await db.prepare("SELECT 1 AS found FROM accounts WHERE id = ?").bind(accountId).first<{ found: number }>()) !== null;
}

/** The providers an account can sign in with, in the order they were added. */
export async function providersOf(db: D1Db, accountId: string): Promise<Provider[]> {
  const rows = await db.prepare("SELECT provider FROM identities WHERE account_id = ? ORDER BY rowid").bind(accountId).all<{ provider: string }>();
  return rows.results.map((row) => row.provider).filter(isProvider);
}

/** The account of an identity, made with it when there is none. A second sign-in racing the first finds the account the first made. */
export async function findOrMakeAccount(db: D1Db, provider: Provider, providerId: string, now: number): Promise<string> {
  const found = await accountOfIdentity(db, provider, providerId);
  if (found) return found;
  const id = randomId(16);
  try {
    await db.batch([db.prepare("INSERT INTO accounts (id, created_at) VALUES (?, ?)").bind(id, now), db.prepare("INSERT INTO identities (provider, provider_id, account_id) VALUES (?, ?, ?)").bind(provider, providerId, id)]);
    return id;
  } catch (error) {
    const raced = await accountOfIdentity(db, provider, providerId);
    if (raced) return raced;
    throw error;
  }
}

export async function addIdentity(db: D1Db, accountId: string, provider: Provider, providerId: string): Promise<void> {
  await db.prepare("INSERT INTO identities (provider, provider_id, account_id) VALUES (?, ?, ?)").bind(provider, providerId, accountId).run();
}

/** A new session: the token is returned once, the table keeps its hash. */
export async function createSession(db: D1Db, accountId: string, now: number): Promise<{ token: string; expiresAt: number }> {
  const token = randomId(32);
  const expiresAt = now + SESSION_MS;
  await db.prepare("INSERT INTO sessions (token_hash, account_id, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(await sha256hex(token), accountId, now, expiresAt).run();
  return { token, expiresAt };
}

export interface SessionRow {
  tokenHash: string;
  accountId: string;
  expiresAt: number;
}

/** The live session of a bearer token, or null for a token that is unknown, ended or expired. */
export async function sessionOf(db: D1Db, token: string, now: number): Promise<SessionRow | null> {
  if (token.length < 20 || token.length > 200) return null;
  const tokenHash = await sha256hex(token);
  const row = await db.prepare("SELECT account_id, expires_at FROM sessions WHERE token_hash = ? AND expires_at > ?").bind(tokenHash, now).first<{ account_id: string; expires_at: number }>();
  return row ? { tokenHash, accountId: row.account_id, expiresAt: row.expires_at } : null;
}

export async function deleteSession(db: D1Db, tokenHash: string): Promise<void> {
  await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
}

/** A one-use code that lets the signed-in session add a second provider. */
export async function createLink(db: D1Db, accountId: string, now: number): Promise<{ code: string; expiresAt: number }> {
  const code = randomId(24);
  const expiresAt = now + LINK_MS;
  await db.prepare("INSERT INTO links (code_hash, account_id, expires_at) VALUES (?, ?, ?)").bind(await sha256hex(code), accountId, expiresAt).run();
  return { code, expiresAt };
}

/** The account a link code was made for, and the code is spent. Null for a code that is unknown, used or expired. */
export async function takeLink(db: D1Db, code: string, now: number): Promise<string | null> {
  const row = await db.prepare("DELETE FROM links WHERE code_hash = ? AND expires_at > ? RETURNING account_id").bind(await sha256hex(code), now).first<{ account_id: string }>();
  return row?.account_id ?? null;
}

/** The statements that delete an account's rows other than its save (store-saves.ts), children first. */
export function accountRows(db: D1Db, accountId: string): D1Statement[] {
  return [
    db.prepare("DELETE FROM sessions WHERE account_id = ?").bind(accountId),
    db.prepare("DELETE FROM links WHERE account_id = ?").bind(accountId),
    db.prepare("DELETE FROM rates WHERE key LIKE ? ESCAPE '\\'").bind(`${accountId.replace(/[\\%_]/g, "\\$&")}:%`),
    db.prepare("DELETE FROM grants WHERE account_id = ? OR other_account_id = ?").bind(accountId, accountId),
    db.prepare("DELETE FROM joins WHERE into_account_id = ? OR from_account_id = ?").bind(accountId, accountId),
    // A sign-in of one of its identities that nobody collected yet names the identity, not the account.
    db.prepare("DELETE FROM grants WHERE EXISTS (SELECT 1 FROM identities WHERE identities.account_id = ? AND identities.provider = grants.provider AND identities.provider_id = grants.provider_id)").bind(accountId),
    db.prepare("DELETE FROM identities WHERE account_id = ?").bind(accountId),
    // The public side: tickets, the account's seats (a room left with no seat is deleted too), then its display name and public id.
    db.prepare("DELETE FROM room_tickets WHERE account_id = ?").bind(accountId),
    // A block goes with either of its two accounts, so no row names a player who is gone.
    db.prepare("DELETE FROM blocks WHERE blocker_id = ? OR blocked_id = ?").bind(accountId, accountId),
    // The account's own reminder rows; a row of a table the delete leaves with no seat goes with the table (below).
    db.prepare("DELETE FROM reminders WHERE sender_id = ?").bind(accountId),
    db.prepare("DELETE FROM open_tells WHERE account_id = ?").bind(accountId),
    db.prepare("DELETE FROM room_seats WHERE account_id = ?").bind(accountId),
    db.prepare("DELETE FROM rooms WHERE NOT EXISTS (SELECT 1 FROM room_seats WHERE room_seats.room_code = rooms.code)"),
    db.prepare("DELETE FROM reminders WHERE room_code NOT IN (SELECT code FROM rooms)"),
    // Reports the account filed go with it; a report about it stays for its time with the account cut from it (docs/online-chat-duties.md, What the build keeps). Its bans stay: they hold a keyed hash, no account.
    db.prepare("DELETE FROM chat_reports WHERE reporter_id = ?").bind(accountId),
    db.prepare("UPDATE chat_reports SET reported_id = NULL WHERE reported_id = ?").bind(accountId),
    db.prepare("DELETE FROM profiles WHERE account_id = ?").bind(accountId),
    db.prepare("DELETE FROM feats WHERE account_id = ?").bind(accountId),
    db.prepare("DELETE FROM feat_syncs WHERE account_id = ?").bind(accountId),
    db.prepare("DELETE FROM printed_ticks WHERE account_id = ?").bind(accountId),
    db.prepare("DELETE FROM feat_posts WHERE account_id = ?").bind(accountId),
    db.prepare("DELETE FROM saves WHERE account_id = ?").bind(accountId),
    db.prepare("DELETE FROM accounts WHERE id = ?").bind(accountId),
  ];
}
