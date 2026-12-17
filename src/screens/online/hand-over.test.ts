// A game leaves its room (hand-over.ts): the standalone game written on this device holds both decks, the seed, the intents and their checks, the online deck marker, and is read back as an open two-handed game.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { handOverGame, handOverId, ONLINE_DECK_ID, onlineLoadout } from "../../campaign/online";
import { ENGINE_VERSION, type ActiveScenario } from "../../campaign/replay";
import { deleteStandalone, readStandalone, writeStandaloneDealt } from "../data/standalone-store";

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

const CODE = "C".repeat(22);
const deck = (hero: string) => ({ heroes: [hero], deck: [], side: [], ringBearer: null });
const loadout = onlineLoadout("a-shadow-of-the-past", "Normal", [deck("01001"), deck("01002")]);
const active = { engineVersion: ENGINE_VERSION, dataHash: 1, world: 7, seed: 12345, intents: [{ type: "Keep" as const }], checks: [99] };

describe("the game of a room that was given up", () => {
  it("is a two-handed standalone game with the room's decks and the online deck marker", () => {
    const game = handOverGame({ code: CODE, campaignId: "the-hobbit", loadout, active });
    expect(game).toMatchObject({ id: handOverId(CODE), campaignId: "the-hobbit", scenarioId: "a-shadow-of-the-past", seatCount: 2, result: null });
    expect(game.loadout?.seats.map((seat) => seat.deckId)).toEqual([ONLINE_DECK_ID, ONLINE_DECK_ID]);
    expect(game.loadout?.seats.map((seat) => seat.heroes)).toEqual([["01001"], ["01002"]]);
    expect(game.active).toBe(active);
  });

  it("is written once for one room, and reads back with its intents and checks", () => {
    const user = openUser();
    const game = handOverGame({ code: CODE, campaignId: "the-hobbit", loadout, active });
    writeStandaloneDealt(user, game);
    writeStandaloneDealt(user, game);
    const read = readStandalone(user, handOverId(CODE));
    expect(read?.unreadable).toBe(false);
    expect(read?.game.seatCount).toBe(2);
    expect(read?.game.active?.seed).toBe(12345);
    expect(read?.game.active?.intents).toEqual([{ type: "Keep" }]);
    expect(read?.game.active?.checks).toEqual([99]);
  });

  it("is deleted again when the room refuses the seat it was written for", () => {
    const user = openUser();
    writeStandaloneDealt(user, handOverGame({ code: CODE, campaignId: "the-hobbit", loadout, active }));
    expect(readStandalone(user, handOverId(CODE))).not.toBeNull();
    // `dropHandOver` deletes the game by the id the room's code gives.
    deleteStandalone(user, handOverId(CODE));
    expect(readStandalone(user, handOverId(CODE))).toBeNull();
  });

  it("carries a repaired game's start state", () => {
    const from = { stateVersion: 1, state: { marker: true } } as unknown as ActiveScenario["from"];
    const game = handOverGame({ code: CODE, campaignId: "the-hobbit", loadout, active: { ...active, ...(from ? { from } : {}), continued: true as const } });
    expect(game.active?.from).toBeDefined();
    expect(game.active?.continued).toBe(true);
  });
});
