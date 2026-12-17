// Block (docs/architecture.md, Accounts, Public tables; docs/plans/online-multiplayer.md, 10): a player's list of other players they blocked, by public id on the wire and by account id here. A block is private: no
// answer, row or message tells the blocked player. It hides the two players' public tables from each other, and the blocked player cannot join the blocker's table with a ticket (`blockedFrom`).
import type { D1Db } from "./env.ts";
import { MAX_BLOCKS } from "./limits.ts";
import { accountOfPublicId } from "./store-profiles.ts";

export interface Blocked {
  publicId: string;
  displayName: string | null;
  blockedAt: number;
}

export type BlockOutcome = { ok: true } | { ok: false; reason: "unknown_player" | "self" | "too_many" };

/** Blocks the player of a public id. A second block of the same player changes nothing. */
export async function addBlock(db: D1Db, blockerId: string, publicId: string, now: number): Promise<BlockOutcome> {
  const blocked = await accountOfPublicId(db, publicId);
  if (!blocked) return { ok: false, reason: "unknown_player" };
  if (blocked === blockerId) return { ok: false, reason: "self" };
  const count = await db.prepare("SELECT COUNT(*) AS total FROM blocks WHERE blocker_id = ?").bind(blockerId).first<{ total: number }>();
  const known = await db.prepare("SELECT 1 AS found FROM blocks WHERE blocker_id = ? AND blocked_id = ?").bind(blockerId, blocked).first<{ found: number }>();
  if (!known && (count?.total ?? 0) >= MAX_BLOCKS) return { ok: false, reason: "too_many" };
  await db.prepare("INSERT INTO blocks (blocker_id, blocked_id, blocked_at) VALUES (?, ?, ?) ON CONFLICT (blocker_id, blocked_id) DO NOTHING").bind(blockerId, blocked, now).run();
  return { ok: true };
}

/** Removes a block. False when the public id is unknown or was not blocked. */
export async function removeBlock(db: D1Db, blockerId: string, publicId: string): Promise<boolean> {
  const blocked = await accountOfPublicId(db, publicId);
  if (!blocked) return false;
  const done = await db.prepare("DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?").bind(blockerId, blocked).run();
  return done.meta.changes > 0;
}

/** The players the account blocked, the newest block first. */
export async function listBlocks(db: D1Db, blockerId: string): Promise<Blocked[]> {
  const found = await db
    .prepare("SELECT profiles.public_id, profiles.display_name, blocks.blocked_at FROM blocks JOIN profiles ON profiles.account_id = blocks.blocked_id WHERE blocks.blocker_id = ? ORDER BY blocks.blocked_at DESC, profiles.public_id LIMIT ?")
    .bind(blockerId, MAX_BLOCKS)
    .all<{ public_id: string; display_name: string | null; blocked_at: number }>();
  return found.results.map((row) => ({ publicId: row.public_id, displayName: row.display_name, blockedAt: row.blocked_at }));
}

/** Whether the host of a room (seat 0) blocked the account: the account then cannot join the table. False for a room with no row. */
export async function blockedFrom(db: D1Db, roomCode: string, accountId: string): Promise<boolean> {
  const row = await db
    .prepare("SELECT 1 AS found FROM room_seats JOIN blocks ON blocks.blocker_id = room_seats.account_id WHERE room_seats.room_code = ? AND room_seats.seat = 0 AND blocks.blocked_id = ?")
    .bind(roomCode, accountId)
    .first<{ found: number }>();
  return row !== null;
}

/** The join condition of `blocks` for a block in either direction between a player (a placeholder, written twice: bind it twice for `?`) and the seat table `seat` (its `account_id`). */
export const blockEitherWay = (player: string, seat: string): string =>
  `(blocks.blocker_id = ${player} AND blocks.blocked_id = ${seat}.account_id) OR (blocks.blocked_id = ${player} AND blocks.blocker_id = ${seat}.account_id)`;

/** Whether either of two accounts blocked the other. */
export async function blockedBetween(db: D1Db, one: string, other: string): Promise<boolean> {
  const row = await db.prepare("SELECT 1 AS found FROM blocks WHERE (blocker_id = ?1 AND blocked_id = ?2) OR (blocker_id = ?2 AND blocked_id = ?1)").bind(one, other).first<{ found: number }>();
  return row !== null;
}

/**
 * Whether a player who is no seat of a room is blocked from watching it: a block in either direction between the account and either seat's account (docs/plans/online-multiplayer.md, 13). A watcher blocked by a player, or who
 * blocked one, gets no ticket, and nothing tells which of the two it was.
 */
export async function blockedAround(db: D1Db, roomCode: string, accountId: string): Promise<boolean> {
  const row = await db
    .prepare(`SELECT 1 AS found FROM room_seats JOIN blocks ON ${blockEitherWay("?1", "room_seats")} WHERE room_seats.room_code = ?2 LIMIT 1`)
    .bind(accountId, roomCode)
    .first<{ found: number }>();
  return row !== null;
}
