// What waits between two requests of one sign-in, each with an expiry and one use: the state that goes to the provider and comes back (a sealed value; a row only marks it spent), the grant the callback
// leaves for the app's verifier, and the ticket of a join the player may confirm (migrations/0001_accounts.sql, 0004_spent_states.sql).
import type { D1Db } from "./env.ts";
import { normalizeClaim, randomId, seal, sha256hex, unseal } from "./encode.ts";
import { GRANT_MS, JOIN_MS, MAX_CLAIM_TRIES, STATE_MS } from "./limits.ts";
import { isProvider, type Provider } from "./providers.ts";
import { readPlace, type Place } from "./return-place.ts";

export type ReturnKind = "web" | "app" | "poll";
export const isReturnKind = (value: string | null): value is ReturnKind => value === "web" || value === "app" || value === "poll";

export interface PendingSignIn {
  provider: Provider;
  challenge: string;
  returnKind: ReturnKind;
  /** The account the sign-in adds an identity to, for a link; null for a plain sign-in. */
  linkAccountId: string | null;
  /** Where the browser goes back to in the app, from the fixed list of return-place.ts; null for the Saves page. */
  place: Place | null;
}

/**
 * The facts of a sealed value, when `value` was sealed here with `secret` (AES-GCM, so it cannot be read or changed outside the Worker) and carries `t: tag`. Null for any other value.
 * The state and the confirm page's value are both read through it.
 */
export async function openSealed(secret: string, value: string, tag: string): Promise<Record<string, unknown> | null> {
  const text = await unseal(secret, value);
  if (text === null) return null;
  let row: unknown;
  try {
    row = JSON.parse(text);
  } catch {
    return null;
  }
  const facts = typeof row === "object" && row !== null && !Array.isArray(row) ? (row as Record<string, unknown>) : null;
  return facts && facts["t"] === tag ? facts : null;
}

/**
 * The state of a sign-in leaving for the provider: the sign-in's facts and an expiry, sealed with `secret`. Nothing is stored when a sign-in starts, so a flood of `GET /sign-in` fills no
 * table and holds no row for ever; a row appears only when the provider's callback arrives with the state (`spendState`).
 */
export async function sealState(secret: string, pending: PendingSignIn, now: number): Promise<string> {
  return seal(secret, JSON.stringify({ t: "state", p: pending.provider, c: pending.challenge, k: pending.returnKind, l: pending.linkAccountId, r: pending.place, e: now + STATE_MS }));
}

/** The sign-in a state belongs to. Null for a state that was not sealed here, was changed or expired; `spendState` says whether it was used already. */
export async function openState(secret: string, state: string, now: number): Promise<PendingSignIn | null> {
  const row = await openSealed(secret, state, "state");
  if (!row) return null;
  const { p, c, k, l, r, e } = row;
  if (typeof p !== "string" || !isProvider(p) || typeof c !== "string" || typeof k !== "string" || !isReturnKind(k) || (l !== null && typeof l !== "string") || typeof e !== "number" || e <= now) return null;
  // A state sealed before places existed has no `r`; one that has it is read again through the list, so a changed value cannot be a place.
  return { provider: p, challenge: c, returnKind: k, linkAccountId: l, place: readPlace(r) };
}

/**
 * Spends a state: true for the one callback that spends it, false for every other (one insert that conflicts, so two parallel callbacks cannot both win). The callback spends it before it asks
 * the provider anything, so one state gives at most one exchange of a code. The row lives as long as the state could, and the scheduled run removes it (`purgePending`).
 */
export async function spendState(db: D1Db, state: string, now: number): Promise<boolean> {
  const written = await db.prepare("INSERT INTO spent_states (state_hash, expires_at) VALUES (?, ?) ON CONFLICT (state_hash) DO NOTHING").bind(await sha256hex(state), now + STATE_MS).run();
  return written.meta.changes === 1;
}

/** What the confirm page's Continue button posts: which app asks, the claim, the place to return to and an expiry, sealed so only a page this server made holds it. */
export async function sealGo(secret: string, kind: "app" | "poll", claim: string, place: Place | null, now: number): Promise<string> {
  return seal(secret, JSON.stringify({ t: "go", k: kind, c: claim, r: place, e: now + GRANT_MS }));
}

/** The app kind, the claim and the place of a confirm page's value, or null when it is not one, was changed or expired. */
export async function openGo(secret: string, value: string, now: number): Promise<{ kind: "app" | "poll"; claim: string; place: Place | null } | null> {
  const row = await openSealed(secret, value, "go");
  if (!row) return null;
  const { k, c, r, e } = row;
  return (k === "app" || k === "poll") && typeof c === "string" && typeof e === "number" && e > now ? { kind: k, claim: c, place: readPlace(r) } : null;
}

/** `link` is a callback of a sign-in that asked to add an identity: nothing is added or joined until the grant is collected. */
export type GrantKind = "session" | "link";

export interface Grant {
  kind: GrantKind;
  provider: Provider;
  /** The account a `link` grant adds its identity to; empty for a `session` grant, whose account is found or made only when the app collects it (so a sign-in nobody collects leaves no account). */
  accountId: string;
  /** The provider's id of the identity that signed in. */
  providerId: string;
  labelSealed: string;
}

/**
 * Leaves the result of a callback under the app's challenge, with the hash of the claim the browser is handed. A grant that waits is never replaced: a second callback for the same
 * challenge (a person who knows it) is refused, and false is returned. An expired grant under the challenge is removed first.
 */
export async function putGrant(db: D1Db, challenge: string, grant: Grant, claim: string, now: number): Promise<boolean> {
  await db.prepare("DELETE FROM grants WHERE challenge = ? AND expires_at <= ?").bind(challenge, now).run();
  const written = await db
    .prepare("INSERT INTO grants (challenge, provider, kind, account_id, provider_id, label_sealed, claim_hash, tries, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?) ON CONFLICT (challenge) DO NOTHING")
    .bind(challenge, grant.provider, grant.kind, grant.accountId, grant.providerId, grant.labelSealed, await sha256hex(normalizeClaim(claim)), now + GRANT_MS)
    .run();
  return written.meta.changes > 0;
}

interface GrantRow {
  kind: GrantKind;
  provider: Provider;
  account_id: string;
  provider_id: string;
  label_sealed: string;
}

/**
 * The grant under a challenge when `claim` is the code its callback handed to the browser, and the grant is deleted. Null when there is none, it expired, or the claim is missing or wrong:
 * a wrong claim counts against the grant, which is deleted at MAX_CLAIM_TRIES, so a short code cannot be guessed. A `link` grant is collected only by a request signed in as the account that
 * asked for the link (`sessionAccountId`), so a link code that another person read adds nothing for them.
 */
export async function takeGrant(db: D1Db, challenge: string, claim: string, sessionAccountId: string | null, now: number): Promise<Grant | null> {
  const row = await db
    .prepare("DELETE FROM grants WHERE challenge = ? AND claim_hash = ? AND expires_at > ? AND tries < ? AND (kind <> 'link' OR account_id = ?) RETURNING kind, provider, account_id, provider_id, label_sealed")
    .bind(challenge, await sha256hex(normalizeClaim(claim)), now, MAX_CLAIM_TRIES, sessionAccountId ?? "")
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

/** Whether a ticket is still good for the join into `intoAccountId`, with no change: the join spends it (`takeJoin`) only after the chosen save is safe. */
export async function peekJoin(db: D1Db, ticket: string, intoAccountId: string, now: number): Promise<string | null> {
  const row = await db.prepare("SELECT from_account_id FROM joins WHERE ticket_hash = ? AND into_account_id = ? AND expires_at > ?").bind(await sha256hex(ticket), intoAccountId, now).first<{ from_account_id: string }>();
  return row?.from_account_id ?? null;
}

/** The account a ticket joins into `intoAccountId`, and the ticket is spent. Null for a ticket that is unknown, used, expired or made for another account. */
export async function takeJoin(db: D1Db, ticket: string, intoAccountId: string, now: number): Promise<string | null> {
  const row = await db.prepare("DELETE FROM joins WHERE ticket_hash = ? AND into_account_id = ? AND expires_at > ? RETURNING from_account_id").bind(await sha256hex(ticket), intoAccountId, now).first<{ from_account_id: string }>();
  return row?.from_account_id ?? null;
}

/** Removes what expired, for the Worker's scheduled run. */
export async function purgePending(db: D1Db, now: number): Promise<void> {
  for (const table of ["spent_states", "grants", "links", "joins", "sessions", "room_tickets"]) await db.prepare(`DELETE FROM ${table} WHERE expires_at <= ?`).bind(now).run();
}
