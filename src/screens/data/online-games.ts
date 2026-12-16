// user.db `online_games` (docs/architecture.md, Online session, The stored copy): the copy of an online game's log, written when the room accepted an entry and read when the table opens. The room is the truth, so a row is a cache:
// one that does not read is deleted and the table opens from the room. Written synchronously, as `writeStandaloneActive` is (`.claude/rules/code-standards.md`, Saving). The rules stay in `src/campaign/online/`.
import { and, count, desc, eq, isNull, lt, or } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { copyJson, parseStoredCopy } from "../../campaign/online/session/copy-json";
import type { StoredCopy } from "../../campaign/online/session/copy";
import { stored } from "./campaign-store";
import { onlineGames } from "./user-schema";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export type OnlineState = "lobby" | "playing" | "over" | "stopped";
const STATES: readonly string[] = ["lobby", "playing", "over", "stopped"];

/** The other player as the row remembers them; both null while no one else sits. */
export type OtherPlayer = { publicId: string; displayName: string } | null;

/** `turn` is whose decision the table waited for when the row was last written: the player's own, the other's, or null when it is not known. `recap` is the list's one line of facts as `recapJson` wrote it (screens/online/recap.ts), or null for a copy with none. */
export type OnlineGameRow = { roomCode: string; scenarioId: string; seat: 0 | 1; other: OtherPlayer; state: OnlineState; turn: "mine" | "theirs" | null; recap: string | null; /** The thanks the other player gave after the game (its id), or null. */ thanked: string | null; updatedAt: number };
export type StoredOnlineGame = OnlineGameRow & { copy: StoredCopy };

// What the screens that show the stored games wait for: the listeners run after each write, and the Scenarios tab's count is kept here, worked out on the write, so a tab that shows it re-renders only when the count changes. The rows are the truth; the count is only the signal.
let version = 0;
let waiting = 0;
let counted: object | null = null;
const listeners = new Set<() => void>();
const countWaiting = <TRun>(user: UserDb<TRun>): number => user.select({ n: count() }).from(onlineGames).where(and(eq(onlineGames.state, "playing"), eq(onlineGames.myTurn, 1))).get()?.n ?? 0;
const changed = <TRun>(user: UserDb<TRun>): void => {
  waiting = countWaiting(user);
  counted = user;
  version += 1;
  for (const listener of listeners) listener();
};
/** For `useSyncExternalStore`: the listener runs after each write or delete of a stored game. Returns its unsubscribe. */
export function subscribeOnlineGames(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
/** The count of writes so far; a screen that lists the rows reads them again when it changes. */
export const onlineGamesVersion = (): number => version;
/** How many stored games are in play and wait for the player (the number the Scenarios tab carries): read from the rows once for a database, then kept by each write. It is a number, so a snapshot of it changes only when the count does. */
export function onlineWaitingCount<TRun>(user: UserDb<TRun>): number {
  if (counted !== user) {
    waiting = countWaiting(user);
    counted = user;
  }
  return waiting;
}

const stateOf = (value: string): OnlineState => (STATES.includes(value) ? (value as OnlineState) : "stopped");

function rowOf(row: Omit<typeof onlineGames.$inferSelect, "copy" | "prepared" | "shownN">): OnlineGameRow {
  const other = row.otherPublicId !== null && row.otherName !== null ? { publicId: row.otherPublicId, displayName: row.otherName } : null;
  return { roomCode: row.roomCode, scenarioId: row.scenarioId, seat: row.mySeat === 1 ? 1 : 0, other, state: stateOf(row.state), turn: row.myTurn === 1 ? "mine" : row.myTurn === 0 ? "theirs" : null, recap: row.recap, thanked: row.thanked, updatedAt: row.updatedAt };
}

const turnColumn = (turn: OnlineGameRow["turn"]): 0 | 1 | null => (turn === "mine" ? 1 : turn === "theirs" ? 0 : null);

/** Writes the copy of the game of `copy.room`: one statement, a new row or the row's columns replaced. The last number shown (`writeOnlineShown`) and the prepared answer are the table's own and stay as they are. */
export function writeOnlineGame<TRun>(user: UserDb<TRun>, copy: StoredCopy, info: { scenarioId: string; other: OtherPlayer; state: OnlineState; turn?: OnlineGameRow["turn"]; recap?: string | null }, now: number = Date.now()): void {
  const values = { scenarioId: info.scenarioId, mySeat: copy.seat, otherPublicId: info.other?.publicId ?? null, otherName: info.other?.displayName ?? null, copy: stored(copyJson(copy)), state: info.state, myTurn: turnColumn(info.turn ?? null), recap: info.recap ?? null, updatedAt: now };
  user.insert(onlineGames).values({ roomCode: copy.room, ...values }).onConflictDoUpdate({ target: onlineGames.roomCode, set: values }).run();
  changed(user);
}

/** The state of a game's row, and the other player when it is known; the copy stays as it was. Nothing is written for a room with no row. */
export function setOnlineState<TRun>(user: UserDb<TRun>, roomCode: string, state: OnlineState, other?: OtherPlayer, turn?: OnlineGameRow["turn"], now: number = Date.now()): void {
  const named = other === undefined ? { state, updatedAt: now } : { state, otherPublicId: other?.publicId ?? null, otherName: other?.displayName ?? null, updatedAt: now };
  const turned = turn === undefined ? named : { ...named, myTurn: turnColumn(turn) };
  // A game that is over or stopped has no question to answer: its prepared answer goes with it.
  const set = state === "over" || state === "stopped" ? { ...turned, prepared: null } : turned;
  user.update(onlineGames).set(set).where(eq(onlineGames.roomCode, roomCode)).run();
  changed(user);
}

/** Keeps the thanks the other player gave (its id). Nothing is written for a room with no row. */
export function writeOnlineThanked<TRun>(user: UserDb<TRun>, roomCode: string, thanked: string): void {
  user.update(onlineGames).set({ thanked }).where(eq(onlineGames.roomCode, roomCode)).run();
  changed(user);
}

/** Keeps the player's prepared answer (as `preparedJson` writes it) in the row of a room, or null to clear it. Nothing is written for a room with no row. */
export function writeOnlinePrepared<TRun>(user: UserDb<TRun>, roomCode: string, prepared: string | null): void {
  user.update(onlineGames).set({ prepared }).where(eq(onlineGames.roomCode, roomCode)).run();
}

/** The prepared answer kept for a room, as written, or null. */
export function readOnlinePrepared<TRun>(user: UserDb<TRun>, roomCode: string): string | null {
  return user.select({ prepared: onlineGames.prepared }).from(onlineGames).where(eq(onlineGames.roomCode, roomCode)).get()?.prepared ?? null;
}

/** The last log number this device showed with the table in view, or null for a row from before it was kept, a row with no such number yet and a room with no row. */
export function readOnlineShown<TRun>(user: UserDb<TRun>, roomCode: string): number | null {
  return user.select({ shownN: onlineGames.shownN }).from(onlineGames).where(eq(onlineGames.roomCode, roomCode)).get()?.shownN ?? null;
}

/** Keeps the last log number shown. It only goes forward, and nothing is written for a room with no row (a spectator's, which keeps none). */
export function writeOnlineShown<TRun>(user: UserDb<TRun>, roomCode: string, n: number): void {
  user.update(onlineGames).set({ shownN: n }).where(and(eq(onlineGames.roomCode, roomCode), or(isNull(onlineGames.shownN), lt(onlineGames.shownN, n)))).run();
}

/** The game of a room with its copy, or null when there is none or the copy does not read (the row is then deleted: the room is the truth). */
export function readOnlineGame<TRun>(user: UserDb<TRun>, roomCode: string): StoredOnlineGame | null {
  const row = user.select().from(onlineGames).where(eq(onlineGames.roomCode, roomCode)).get();
  if (!row) return null;
  const copy = parseStoredCopy(row.copy);
  if (!copy || copy.room !== row.roomCode) {
    deleteOnlineGame(user, roomCode);
    return null;
  }
  return { ...rowOf(row), copy };
}

/** The games, the newest first, without their copies (a list reads columns, never the log). */
export function listOnlineGames<TRun>(user: UserDb<TRun>): OnlineGameRow[] {
  const columns = { roomCode: onlineGames.roomCode, scenarioId: onlineGames.scenarioId, mySeat: onlineGames.mySeat, otherPublicId: onlineGames.otherPublicId, otherName: onlineGames.otherName, state: onlineGames.state, myTurn: onlineGames.myTurn, recap: onlineGames.recap, thanked: onlineGames.thanked, updatedAt: onlineGames.updatedAt };
  return user.select(columns).from(onlineGames).orderBy(desc(onlineGames.updatedAt)).all().map(rowOf);
}

/** Deletes the game of a room: its run was written, or the room is gone. */
export function deleteOnlineGame<TRun>(user: UserDb<TRun>, roomCode: string): void {
  user.delete(onlineGames).where(eq(onlineGames.roomCode, roomCode)).run();
  changed(user);
}
