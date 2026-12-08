// What waits between two requests of one sign-in, each with an expiry and one use: the state that goes to the provider and comes back, the grant the callback leaves for the app's
// verifier, and the ticket of a join the player may confirm (migrations/0001_accounts.sql).
import type { D1Db } from "./env.ts";
import { normalizeClaim, randomId, sha256hex } from "./encode.ts";
import { GRANT_MS, JOIN_MS, MAX_CLAIM_TRIES, MAX_PENDING_SIGN_INS, STATE_MS } from "./limits.ts";
import type { Provider } from "./providers.ts";

export type ReturnKind = "web" | "app" | "poll";
export const isReturnKind = (value: string | null): value is ReturnKind => value === "web" || value === "app" || value === "poll";

export interface PendingSignIn {
  provider: Provider;
  challenge: string;
  returnKind: ReturnKind;
  /** The account the sign-in adds an identity to, for a link; null for a plain sign-in. */
  linkAccountId: string | null;
}

/** A new state for a sign-in leaving for the provider, or null while too many are waiting. */
export async function createState(db: D1Db, pending: PendingSignIn, now: number): Promise<string | null> {
  await db.prepare("DELETE FROM states WHERE expires_at <= ?").bind(now).run();
  const waiting = await db.prepare("SELECT COUNT(*) AS n FROM states").first<{ n: number }>();
  if ((waiting?.n ?? 0) >= MAX_PENDING_SIGN_INS) return null;
  const state = randomId(32);
  await db
    .prepare("INSERT INTO states (state_hash, provider, challenge, return_kind, link_account_id, expires_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(await sha256hex(state), pending.provider, pending.challenge, pending.returnKind, pending.linkAccountId, now + STATE_MS)
    .run();
  return state;
}

interface StateRow {
  provider: Provider;
  challenge: string;
  return_kind: ReturnKind;
  link_account_id: string | null;
}

/** The sign-in a state belongs to, and the state is spent. Null for a state that is unknown, already used or expired. */
export async function takeState(db: D1Db, state: string, now: number): Promise<PendingSignIn | null> {
  const row = await db.prepare("DELETE FROM states WHERE state_hash = ? AND expires_at > ? RETURNING provider, challenge, return_kind, link_account_id").bind(await sha256hex(state), now).first<StateRow>();
  return row ? { provider: row.provider, challenge: row.challenge, returnKind: row.return_kind, linkAccountId: row.link_account_id } : null;
}

/** `link` is a callback of a sign-in that asked to add an identity: nothing is added or joined until the grant is collected. */
export type GrantKind = "session" | "link";

export interface Grant {
  kind: GrantKind;
  provider: Provider;
  accountId: string;
  /** The provider's id of the identity a `link` grant adds; null for a `session` grant. */
  providerId: string | null;
  labelSealed: string;
}

/** Leaves the result of a callback under the app's challenge, with the hash of the claim the browser is handed. A second callback for the same challenge replaces the first. */
export async function putGrant(db: D1Db, challenge: string, grant: Grant, claim: string, now: number): Promise<void> {
  await db
    .prepare("INSERT OR REPLACE INTO grants (challenge, provider, kind, account_id, provider_id, label_sealed, claim_hash, tries, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)")
    .bind(challenge, grant.provider, grant.kind, grant.accountId, grant.providerId, grant.labelSealed, await sha256hex(normalizeClaim(claim)), now + GRANT_MS)
    .run();
}

interface GrantRow {
  kind: GrantKind;
  provider: Provider;
  account_id: string;
  provider_id: string | null;
  label_sealed: string;
}

/**
 * The grant under a challenge when `claim` is the code its callback handed to the browser, and the grant is deleted. Null when there is none, it expired, or the claim is missing or wrong:
 * a wrong claim counts against the grant, which is deleted at MAX_CLAIM_TRIES, so a short code cannot be guessed.
 */
export async function takeGrant(db: D1Db, challenge: string, claim: string, now: number): Promise<Grant | null> {
  const row = await db
    .prepare("DELETE FROM grants WHERE challenge = ? AND claim_hash = ? AND expires_at > ? AND tries < ? RETURNING kind, provider, account_id, provider_id, label_sealed")
    .bind(challenge, await sha256hex(normalizeClaim(claim)), now, MAX_CLAIM_TRIES)
    .first<GrantRow>();
  if (!row) {
    // One statement spends the try and deletes the grant at the limit, so parallel wrong claims cannot all pass the check.
    await db.prepare("UPDATE grants SET tries = tries + 1 WHERE challenge = ? AND expires_at > ? AND tries < ?").bind(challenge, now, MAX_CLAIM_TRIES).run();
    await db.prepare("DELETE FROM grants WHERE challenge = ? AND tries >= ?").bind(challenge, MAX_CLAIM_TRIES).run();
  }
  return row ? { kind: row.kind, provider: row.provider, accountId: row.account_id, providerId: row.provider_id, labelSealed: row.label_sealed } : null;
}

/** A ticket for the join of `from` into `into`, which only a request signed in as `into` can confirm. */
export async function createJoin(db: D1Db, intoAccountId: string, fromAccountId: string, now: number): Promise<{ ticket: string; expiresAt: number }> {
  const ticket = randomId(24);
  const expiresAt = now + JOIN_MS;
  await db.prepare("INSERT INTO joins (ticket_hash, into_account_id, from_account_id, expires_at) VALUES (?, ?, ?, ?)").bind(await sha256hex(ticket), intoAccountId, fromAccountId, expiresAt).run();
  return { ticket, expiresAt };
}

/** The account a ticket joins into `intoAccountId`, and the ticket is spent. Null for a ticket that is unknown, used, expired or made for another account. */
export async function takeJoin(db: D1Db, ticket: string, intoAccountId: string, now: number): Promise<string | null> {
  const row = await db.prepare("DELETE FROM joins WHERE ticket_hash = ? AND into_account_id = ? AND expires_at > ? RETURNING from_account_id").bind(await sha256hex(ticket), intoAccountId, now).first<{ from_account_id: string }>();
  return row?.from_account_id ?? null;
}

/** Removes what expired, for the Worker's scheduled run. */
export async function purgePending(db: D1Db, now: number): Promise<void> {
  for (const table of ["states", "grants", "links", "joins", "sessions"]) await db.prepare(`DELETE FROM ${table} WHERE expires_at <= ?`).bind(now).run();
}
