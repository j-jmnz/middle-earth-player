// A game that leaves its room (docs/architecture.md, Online session, Seats in play): the online store's game written as a standalone one on this device (`handOverGame`), the table's copy deleted and the store closed. Run
// from an event, never from a render. Null when the device does not hold the game whole (`canHandOver`).
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { handOverGame, handOverId, type OnlineStore } from "../../campaign/online";
import { deleteStandalone, writeStandaloneDealt } from "../data/standalone-store";
import { finishTable } from "./table";
import { dealtOf } from "./table-store";

type UserDb = BaseSQLiteDatabase<"sync", unknown>;

/**
 * Writes the game as a standalone one and leaves the room's table where it is; returns the id, or null when nothing was written. The game is written before a seat message goes out (take the seat, go on
 * alone), so a room that closes at once and a lost close frame cannot leave the game nowhere; `dropHandOver` deletes it when the room refuses. The id comes from the room's code, so a second write is the same row.
 */
export function writeHandOver(user: UserDb, store: OnlineStore): string | null {
  const dealt = dealtOf(store);
  const { active, room } = store.session;
  if (!dealt || !active || !room || !store.getSnapshot().canHandOver) return null;
  const game = handOverGame({ code: room.code, campaignId: dealt.world.campaign.id, loadout: dealt.loadout, active });
  writeStandaloneDealt(user, game);
  return game.id;
}

/** Deletes the game `writeHandOver` wrote for a room that did not take the seat. */
export function dropHandOver(user: UserDb, code: string): void {
  deleteStandalone(user, handOverId(code));
}

const asked = new WeakMap<OnlineStore, string>();

/** Writes the game, then asks the room for the seat (a game the room takes the seat of closes at once, and a lost close frame must not leave the game nowhere). False when nothing was sent. */
export function askSeat(user: UserDb, store: OnlineStore): boolean {
  const code = store.session.room?.code;
  if (!code || !store.getSnapshot().canSendSeat || writeHandOver(user, store) === null) return false;
  asked.set(store, code);
  store.dispatch({ type: "takeSeat" });
  return true;
}

/** The room refused the seat, or this place ended another way: the game written for `askSeat` is deleted. Nothing happens when no seat was asked for. */
export function retractSeat(user: UserDb, store: OnlineStore): void {
  const code = asked.get(store);
  if (code === undefined) return;
  asked.delete(store);
  dropHandOver(user, code);
}

/** Writes the game and leaves the room's table; returns the id of the standalone game, or null when nothing was written. */
export function handOver(user: UserDb, store: OnlineStore): string | null {
  const id = writeHandOver(user, store);
  const code = store.session.room?.code;
  if (id && code) finishTable(user, code);
  return id;
}
