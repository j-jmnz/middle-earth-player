// The limit of Remind on Discord (migrations/0011_reminders.sql): one reminder from one player at one table in `REMIND_GAP_MS`. The time is claimed before the bot is asked, in one statement, so two taps at once send
// one message; a send that failed gives the time back, so a Discord failure does not use the limit up.
import type { D1Db } from "./env.ts";
import { REMIND_GAP_MS } from "./limits.ts";
import { blockedBetween } from "./store-blocks.ts";

export type Claim = { ok: true; previous: number | null } | { ok: false; nextAt: number };

/** Claims the sender's next reminder at the table at `now`: ok with the time of the one before it (null for the first), or the time the next is allowed. */
export async function claimReminder(db: D1Db, senderId: string, room: string, now: number): Promise<Claim> {
  const before = await db.prepare("SELECT sent_at FROM reminders WHERE sender_id = ? AND room_code = ?").bind(senderId, room).first<{ sent_at: number }>();
  const done = await db
    .prepare("INSERT INTO reminders (sender_id, room_code, sent_at) VALUES (?, ?, ?) ON CONFLICT (sender_id, room_code) DO UPDATE SET sent_at = excluded.sent_at WHERE reminders.sent_at <= ?")
    .bind(senderId, room, now, now - REMIND_GAP_MS)
    .run();
  if (done.meta.changes > 0) return { ok: true, previous: before?.sent_at ?? null };
  const held = await db.prepare("SELECT sent_at FROM reminders WHERE sender_id = ? AND room_code = ?").bind(senderId, room).first<{ sent_at: number }>();
  return { ok: false, nextAt: (held?.sent_at ?? now) + REMIND_GAP_MS };
}

/** Gives a claim back after a failed send: the time before it returns, or the row goes when there was none. Only the claim made at `claimed` is undone. */
export async function releaseReminder(db: D1Db, senderId: string, room: string, claimed: number, previous: number | null): Promise<void> {
  if (previous === null) await db.prepare("DELETE FROM reminders WHERE sender_id = ? AND room_code = ? AND sent_at = ?").bind(senderId, room, claimed).run();
  else await db.prepare("UPDATE reminders SET sent_at = ? WHERE sender_id = ? AND room_code = ? AND sent_at = ?").bind(previous, senderId, room, claimed).run();
}

/** The daily run: deletes the rows whose gap is over and the rows of rooms that are gone, so a row never outlives the limit it holds. */
export async function purgeReminders(db: D1Db, now: number): Promise<void> {
  await db.prepare("DELETE FROM reminders WHERE sent_at <= ? OR room_code NOT IN (SELECT code FROM rooms)").bind(now - REMIND_GAP_MS).run();
}

export interface RemindSetting {
  /** The player's switch "Let players remind me on Discord". Off until the player turns it on. */
  on: boolean;
  /** Whether the account has a Discord sign-in: only such an account can get a reminder, whatever the switch says. */
  discord: boolean;
}

/** The Discord id of the account's Discord sign-in, or null. */
export async function discordIdOf(db: D1Db, accountId: string): Promise<string | null> {
  const row = await db.prepare("SELECT provider_id FROM identities WHERE account_id = ? AND provider = 'discord'").bind(accountId).first<{ provider_id: string }>();
  return row?.provider_id ?? null;
}

/** The switch and whether it can matter. An account with no profile row yet has the default (off). */
export async function readSetting(db: D1Db, accountId: string): Promise<RemindSetting> {
  const row = await db.prepare("SELECT remind_me FROM profiles WHERE account_id = ?").bind(accountId).first<{ remind_me: number }>();
  return { on: (row?.remind_me ?? 0) === 1, discord: (await discordIdOf(db, accountId)) !== null };
}

/** Sets the switch of an account whose profile exists (the route reads the profile first). */
export async function writeSetting(db: D1Db, accountId: string, on: boolean): Promise<void> {
  await db.prepare("UPDATE profiles SET remind_me = ? WHERE account_id = ?").bind(on ? 1 : 0, accountId).run();
}

export interface Pair {
  scenarioId: string;
  state: string;
  /** The account that holds the other seat, or null when the caller holds no seat or the other seat is empty. */
  target: string | null;
  /** Whether either player blocked the other. */
  blocked: boolean;
}

/** What a reminder from `senderId` at the room needs: the scenario, the room's state and the other seat's account. Null for a room with no row. */
export async function pairAt(db: D1Db, code: string, senderId: string): Promise<Pair | null> {
  const room = await db.prepare("SELECT state, scenario_id FROM rooms WHERE code = ?").bind(code).first<{ state: string; scenario_id: string }>();
  if (!room) return null;
  const seats = await db.prepare("SELECT account_id FROM room_seats WHERE room_code = ?").bind(code).all<{ account_id: string }>();
  const ids = seats.results.map((seat) => seat.account_id);
  const target = ids.includes(senderId) ? (ids.find((id) => id !== senderId) ?? null) : null;
  const blocked = target !== null && (await blockedBetween(db, senderId, target));
  return { scenarioId: room.scenario_id, state: room.state, target, blocked };
}
