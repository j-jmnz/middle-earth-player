// Rules: dcce.island-map, mec109.setup (data/rules/entries.json); ledger line 905101:A:2. The Temple of the Deceived Nightmare deal on the real Setup: the Island Map has six columns, the Edge of the Temple locations in the two middle ones.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../effects/index.ts";
import { expectOk } from "../rules/core/test-fixture.ts";
import { reduce, startScenario } from "../rules/engine/reduce.ts";
import { cardAt, cellOf, colsOf, EDGE_CODES, islandOf, templeCells } from "../rules/families/island/map.ts";
import { loadAnyScenario, loadCampaign } from "../../scripts/data/load-scenarios.ts";
import { temporaryCatalog } from "../../test/harness/temp-catalog.ts";
import prebuilt from "../../data/decks/prebuilt.json" with { type: "json" };

import { contextOf } from "./session.ts";
import { buildStart } from "./start.ts";
import { loadWorld } from "./world.ts";

const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));

describe("the Island Map of six columns (905101:A:2)", () => {
  it("lays the nine Lost Islands in three columns, the six Edge of the Temple locations in two and the three Temple locations in the last, on the Nightmare setup", () => {
    const campaign = loadCampaign("dream-chaser");
    const core = prebuilt.find((entry) => entry.id === "core-spirit");
    const deck = core?.cards.flatMap((card) => Array.from({ length: card.count }, () => card.code)) ?? [];
    const heroes = core?.heroes ?? [];
    const loaded = loadWorld(catalog, campaign, loadAnyScenario("temple-of-the-deceived"), EFFECTS, [...heroes, ...deck]);
    const ctx = contextOf(loaded);
    const start = buildStart({ campaign, scenario: loaded.scenario, seatCount: 1, seed: 1, threatModifier: 0, seats: [{ heroes, deck }], difficulty: "Nightmare", effects: loaded.effects, mode: "standalone" });
    let state = startScenario(start, ctx);
    while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
    const island = islandOf(state);
    expect(state.failure ?? null).toBeNull();
    expect(island).toBeDefined();
    expect(island!.cells).toHaveLength(18);
    expect(colsOf(island!)).toBe(6);
    const codeAt = (row: number, col: number) => state.cards[cardAt(island!, row, col) ?? ""]?.code ?? "";
    for (let row = 0; row < 3; row += 1) {
      expect(EDGE_CODES).not.toContain(codeAt(row, 0));
      expect(EDGE_CODES).toContain(codeAt(row, 3));
      expect(EDGE_CODES).toContain(codeAt(row, 4));
    }
    expect(templeCells(state).map((id) => state.cards[id]?.code).sort()).toEqual(["12068", "12069", "12069"]);
    expect(cellOf(island!, templeCells(state)[0] ?? "")?.col).toBe(5);
  });
});

