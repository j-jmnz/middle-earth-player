// The order of each open game's hands survives a restart in user.db `settings` (key "hand-orders"), beside the save and not in it.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { twoHanded } from "../../play/store/seat-fixture";
import { createTableStore } from "../../play/store/store";
import { HAND_ORDERS_KEY, keepHandOrders, parseHandOrders, withGameOrders, type KeptOrder } from "./hand-orders";
import { readRow } from "../data/settings-row";

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return { sqlite, user: drizzle(sqlite) };
}

const duo = twoHanded();
const table = (seed = duo.state.seed) => createTableStore({ ctx: duo.ctx, game: { ...duo.state, seed } });

describe("the kept orders", () => {
  it("come back when the game is opened again, and in no other game or deal", () => {
    const { user } = openUser();
    const order = duo.seats[0].hand.toReversed();
    const store = table();
    keepHandOrders(store, user, "save:one");
    store.getState().setHandOrder(0, order);

    const opened = (game: string, seed?: number) => {
      const again = table(seed);
      keepHandOrders(again, user, game);
      return again.getState().handOrders;
    };
    expect(opened("save:one")).toEqual([order]);
    expect(opened("save:two")).toEqual([]);
    expect(opened("save:one", 99)).toEqual([]);
  });

  it("leave the row when the hand is put back as drawn", () => {
    const { user } = openUser();
    const store = table();
    keepHandOrders(store, user, "save:one");
    store.getState().setHandOrder(0, duo.seats[0].hand.toReversed());
    store.getState().setHandOrder(0, []);
    expect(readRow(user, HAND_ORDERS_KEY, parseHandOrders)).toEqual([]);
  });

  it("do not stop a game whose row cannot be read or written", () => {
    const { sqlite, user } = openUser();
    sqlite.exec("drop table settings");
    const store = table();
    keepHandOrders(store, user, "save:one");
    store.getState().setHandOrder(0, duo.seats[0].hand.toReversed());
    expect(store.getState().handOrders).toHaveLength(1);
  });

  it("are bounded, the oldest game going first", () => {
    let kept: readonly KeptOrder[] = [];
    for (let at = 0; at < 30; at += 1) kept = withGameOrders(kept, { game: `save:${at}`, deal: "d", orders: [["a"]] });
    expect(kept).toHaveLength(20);
    expect(kept[0]?.game).toBe("save:10");
    expect(withGameOrders(kept, { game: "save:10", deal: "d", orders: [["b"]] }).at(-1)?.game).toBe("save:10");
  });

  it("read past what does not have their shape", () => {
    const good = { game: "save:one", deal: "d", orders: [[], ["a"]] };
    expect(parseHandOrders([good, null, { game: 1 }, { ...good, orders: [[1]] }])).toEqual([good]);
    expect(parseHandOrders("x")).toEqual([]);
  });
});
