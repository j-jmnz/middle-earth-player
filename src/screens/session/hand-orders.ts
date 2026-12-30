// user.db `settings` key "hand-orders": the order the player keeps each open game's hands in (src/play/store/hand-order.ts), so a game opened again shows them as they were left.
// It stands beside the save and not in it: the order is no move of the game, so it changes no intent, checkpoint or online table. A game is named by its save, standalone game or
// online room, with its deal, since a scenario dealt again numbers its cards again.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { ScenarioState, TableStore } from "../../play/store/store";
import type { HandOrders } from "../../play/store/hand-order";
import { readRow, writeRow } from "../data/settings-row";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export const HAND_ORDERS_KEY = "hand-orders";
// The games kept, the last one ordered at the end: past this many the oldest is dropped, so games that were finished or deleted do not pile up.
const KEPT = 20;

export type KeptOrder = { game: string; deal: string; orders: HandOrders };

const dealOf = (game: ScenarioState): string => `${game.scenarioId}:${game.seed}`;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const isIds = (value: unknown): value is readonly string[] => Array.isArray(value) && value.every((id) => typeof id === "string");

/** The stored list; an entry that does not read is left out. */
export function parseHandOrders(value: unknown): readonly KeptOrder[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    if (!isRecord(entry) || typeof entry.game !== "string" || typeof entry.deal !== "string" || !Array.isArray(entry.orders) || !entry.orders.every(isIds)) return [];
    return [{ game: entry.game, deal: entry.deal, orders: entry.orders }];
  });
}

/** The list with one game's orders put at the end, or taken out when every hand of it stands as drawn. */
export function withGameOrders(kept: readonly KeptOrder[], next: KeptOrder): readonly KeptOrder[] {
  const others = kept.filter((entry) => entry.game !== next.game);
  return next.orders.some((order) => order.length > 0) ? [...others, next].slice(-KEPT) : others;
}

// A row that cannot be read or written costs the order only, never the game: the hand is then as drawn.
function read<TRun>(user: Db<TRun>): readonly KeptOrder[] {
  try {
    return readRow(user, HAND_ORDERS_KEY, parseHandOrders);
  } catch {
    return [];
  }
}

function write<TRun>(user: Db<TRun>, next: KeptOrder): void {
  try {
    writeRow(user, HAND_ORDERS_KEY, withGameOrders(read(user), next));
  } catch {
    // Said above.
  }
}

/** Gives a table the orders its game was left with, and writes each later change. `game` names it: `save:<id>`, `standalone:<id>` or `room:<code>`. */
export function keepHandOrders<TRun>(store: TableStore, user: Db<TRun>, game: string): void {
  const deal = dealOf(store.getState().game);
  const left = read(user).find((entry) => entry.game === game && entry.deal === deal);
  if (left) store.setState({ handOrders: left.orders });
  store.subscribe((state, before) => {
    if (state.handOrders !== before.handOrders) write(user, { game, deal: dealOf(state.game), orders: state.handOrders });
  });
}
