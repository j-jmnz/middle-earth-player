// Tell me on Discord when a public table opens (migrations/0015_tell_open.sql; docs/architecture.md, Accounts, Tell me on Discord). The player's switch lives on the profile, beside the reminder's, and a player is told by one
// direct message when a public table that its host announced opens. The limits are rows: at most `TELL_PER_DAY` messages in a day for a player, one message for a table, never to the host, never when either blocked the
// other, only to an account with a Discord sign-in, and at most `TELL_CAP` players for one table (the player told least recently first, then the one who turned the switch on first). A claim is made before the bot is asked, in
// one statement, so two tables that open at once cannot pass the day's limit.
import type { D1Db } from "./env.ts";
import { TELL_CAP, TELL_DAY_MS, TELL_PER_DAY } from "./limits.ts";
import { discordIdOf } from "./store-reminders.ts";

export interface TellSetting {
  /** The player's switch "Tell me on Discord when a public table opens". Off until the player turns it on. */
  on: boolean;
  /** Whether the account has a Discord sign-in: only such an account can be told, whatever the switch says. */
  discord: boolean;
}

/** The switch and whether it can matter. An account with no profile row yet has the default (off). */
export async function readTell(db: D1Db, accountId: string): Promise<TellSetting> {
  const row = await db.prepare("SELECT tell_open FROM profiles WHERE account_id = ?").bind(accountId).first<{ tell_open: number }>();
  return { on: (row?.tell_open ?? 0) === 1, discord: (await discordIdOf(db, accountId)) !== null };
}

/** Sets the switch of an account whose profile exists. Turning it on records the time, which orders the players of one opening. */
export async function writeTell(db: D1Db, accountId: string, on: boolean, now: number): Promise<void> {
  await db.prepare("UPDATE profiles SET tell_open_at = CASE WHEN ? = 1 AND tell_open = 0 THEN ? ELSE tell_open_at END, tell_open = ? WHERE account_id = ?").bind(on ? 1 : 0, now, on ? 1 : 0, accountId).run();
}

export interface Recipient {
  accountId: string;
  discordId: string;
}

/** The players a table's opening may tell, at most `TELL_CAP`: switch on, a Discord sign-in, not the host, no block either way and fewer than `TELL_PER_DAY` messages in the last day. */
export async function recipientsFor(db: D1Db, hostId: string, now: number): Promise<Recipient[]> {
  const found = await db
    .prepare(
      `SELECT profiles.account_id AS accountId, identities.provider_id AS discordId FROM profiles
       JOIN identities ON identities.account_id = profiles.account_id AND identities.provider = 'discord'
       WHERE profiles.tell_open = 1 AND profiles.account_id <> ?
         AND NOT EXISTS (SELECT 1 FROM blocks WHERE (blocker_id = ? AND blocked_id = profiles.account_id) OR (blocker_id = profiles.account_id AND blocked_id = ?))
         AND (SELECT COUNT(*) FROM open_tells WHERE open_tells.account_id = profiles.account_id AND open_tells.sent_at > ?) < ?
       ORDER BY COALESCE((SELECT MAX(sent_at) FROM open_tells WHERE open_tells.account_id = profiles.account_id), 0), COALESCE(profiles.tell_open_at, 0), profiles.account_id
       LIMIT ?`,
    )
    .bind(hostId, hostId, hostId, now - TELL_DAY_MS, TELL_PER_DAY, TELL_CAP)
    .all<Recipient>();
  return found.results;
}

/** Claims the player's message about the table at `now`: false when the day's limit is used up or the player was told about this table already. */
export async function claimTell(db: D1Db, accountId: string, room: string, now: number): Promise<boolean> {
  const done = await db
    .prepare("INSERT INTO open_tells (account_id, room_code, sent_at) SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM open_tells WHERE account_id = ? AND sent_at > ?) < ? ON CONFLICT (account_id, room_code) DO NOTHING")
    .bind(accountId, room, now, accountId, now - TELL_DAY_MS, TELL_PER_DAY)
    .run();
  return done.meta.changes > 0;
}

/** Gives a claim back after a send that failed through no fault of the player (the bot or Discord was down). */
export async function releaseTell(db: D1Db, accountId: string, room: string): Promise<void> {
  await db.prepare("DELETE FROM open_tells WHERE account_id = ? AND room_code = ?").bind(accountId, room).run();
}

/** The daily run: deletes the rows whose day is over and the rows of rooms that are gone. */
export async function purgeTells(db: D1Db, now: number): Promise<void> {
  await db.prepare("DELETE FROM open_tells WHERE sent_at <= ? OR room_code NOT IN (SELECT code FROM rooms)").bind(now - TELL_DAY_MS).run();
}
