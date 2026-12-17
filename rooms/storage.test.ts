// The room's SQL (docs/architecture.md, Room server, Storage) on node:sqlite: every `store` effect of seeded random games is written to real tables, and what a woken object reads back from them is the state in memory.
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

import type { SqlRow, SqlStorage } from "./env.ts";
import { playRandom } from "./random-game.ts";
import { applyOps, createSchema, loadStored } from "./storage.ts";

function sqlite(): { db: DatabaseSync; sql: SqlStorage } {
  const db = new DatabaseSync(":memory:");
  // As on Cloudflare, a statement runs when `exec` is called, not when the rows are read.
  return {
    db,
    sql: {
      exec: (query, ...bindings) => {
        const rows = db.prepare(query).all(...bindings).map((row) => ({ ...row }) as SqlRow);
        return { toArray: () => rows };
      },
    },
  };
}

describe("storage", () => {
  it.each([3, 7, 11, 19, 23, 31])("gives back the state after a sleep (seed %i)", (seed) => {
    const { db, sql } = sqlite();
    createSchema(sql);
    let written = 0;
    const h = playRandom(seed, 500, (state) => {
      for (; written < state.effects.length; written += 1) {
        const effect = state.effects[written];
        if (effect?.type === "store") {
          db.exec("BEGIN");
          applyOps(sql, effect.ops);
          db.exec("COMMIT");
        }
      }
    });
    const stored = loadStored(sql);
    expect(JSON.parse(JSON.stringify({ ...stored, log: stored.log }))).toEqual(JSON.parse(JSON.stringify({ chat: h.room.chat, head: h.room.head, decks: h.room.decks, log: h.room.log, base: h.room.base, pending: h.room.pending })));
    expect(h.room.log.length).toBeGreaterThanOrEqual(0);
  });

  it("holds nothing after a wipe", () => {
    const { sql } = sqlite();
    createSchema(sql);
    createSchema(sql);
    applyOps(sql, [{ op: "deck", seat: 0, deck: { a: 1 } }, { op: "append", entry: { kind: "intent", n: 1, seat: 0, id: "i", intent: 1 } }, { op: "wipe" }]);
    expect(loadStored(sql)).toEqual({ head: null, decks: [null, null], log: [], base: null, chat: [], pending: {} });
  });
});
