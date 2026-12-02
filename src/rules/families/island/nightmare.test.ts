// Rules: dcce.island-map, dcce.exploration, dcce.uncharted, rr.play-and-put-into-play (data/rules/entries.json); ledger lines 905101:A:2, 905101:A:3, 905103:A:1, 905106:A:1, 905107:A:2, 905108:A:1, 905109:A:1. The Temple of the Deceived Nightmare deck's engine
// facts on the scenario's table (test/scenarios/temple-of-the-deceived/scene.ts): the map of six columns, the swap of the active location, the flip back, the bar on a second card, the row of the active location, and the exploration the setup card hears.
import { beforeAll, describe, expect, it } from "vitest";

import { holds } from "../../interpret/conditions.ts";
import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import { travelTo } from "../../quest/quest.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { idOf, resolveRecords } from "../../../../test/harness/scene-kit.ts";
import { loadTempleWorld, templeTable, type TempleLayout, type TempleWorld } from "../../../../test/scenarios/temple-of-the-deceived/scene.ts";
import { cardAt, islandOf, syncIsland } from "./map.ts";
import { playBarred } from "./nightmare.ts";

let world: TempleWorld;

beforeAll(async () => {
  world = await loadTempleWorld();
  for (const [code, card] of await loadPrinted(["905101", "905102", "905103", "905104", "905105", "905106", "905107", "905108", "905109"])) world.cards.set(code, card);
});

const make = (layout: TempleLayout = {}) => templeTable(world, layout);

const FACEUP_MAP = ["12072", "12073", "12074", "?11072", "?12068", "11073", "11074", "12072", "12073", "?12069", "12074", "11072", "11073", "11074", "?12069"];
const firstOption = (state: ReturnType<typeof make>["state"]): string => (state.window && "options" in state.window ? (state.window.options[0] ?? "") : "");

describe("Deceitful Island's When Revealed (905107:A:2)", () => {
  it("swaps the active location with a card above, below or to its left, keeps it the active location, then flips each adjacent faceup location back, with its progress gone", () => {
    const made = make({ map: FACEUP_MAP, at: 7, cellProgress: [[7, 2], [6, 3]] });
    const before = made.state.uncharted!.island!.cells;
    const active = made.state.activeLocation!;
    const source = idOf(made.state, "12072");
    const { state } = resolveRecords(made.state, made.ctx, "905107", "whenRevealed", source, firstOption);
    const after = state.uncharted!.island!.cells;
    // The first option is the card above (row 0, column 2): it and the active location trade places.
    expect(after[2]).toBe(active);
    expect(after[7]).toBe(before[2]);
    expect(state.activeLocation).toBe(active);
    expect(state.cards[active]?.progress).toBe(2);
    // Adjacent now: the active location is at cell 2, its neighbors are cells 1, 3 and 7. Cell 1 shows its location side, so it flips back; cell 3 lies Uncharted already.
    expect(state.cards[after[1] ?? ""]?.face).toBe("B");
    expect(state.cards[after[3] ?? ""]?.face).toBe("B");
  });
});

describe("what the cards read", () => {
  it("holds the row of the active location (905106:A:1)", () => {
    const made = make({ map: true, at: 7 });
    const at = { actor: 0, sourceId: null, returned: 0 };
    expect(holds(made.state, { kind: "island", activeRow: 1 }, at, made.ctx)).toBe(true);
    expect(holds(made.state, { kind: "island", activeRow: 0 }, at, made.ctx)).toBe(false);
    expect(resolveAmount(made.state, { islandLeftCount: true }, frameScope(made.state, 0, null), made.ctx)).toBe(2);
  });

  it("bars a second card played in the round while Temple Foothills holds the flag, and not a card put into play (905103:A:1)", () => {
    const made = make({ map: true });
    const flagged = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: "table", sourceId: made.hero, stat: "onePlayEachRound" as const, amount: 1, until: "endOfGame" as const }] };
    expect(playBarred(flagged, {})).toBe(false);
    const played = { ...flagged, played: [{ id: "x", code: "filler", seat: 0, round: flagged.round, phase: flagged.phase }] };
    expect(playBarred(played, {})).toBe(true);
    expect(playBarred(played, { putting: true })).toBe(false);
  });

  it("announces the location the players travel away from as explored (905101:A:3)", () => {
    const made = make({ map: FACEUP_MAP, at: 7, cellProgress: [[7, 99]], phase: "Travel" });
    const island = islandOf(made.state)!;
    const target = cardAt(island, 1, 1)!;
    const exploring = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: "table", sourceId: made.hero, stat: "exploration" as const, amount: 1, until: "endOfGame" as const }] };
    const traveled = travelTo(syncIsland(exploring, made.ctx), target, made.ctx.cards, []);
    expect(traveled?.pendingEvents?.some((event) => event.trigger === "islandExplored" && event.subject === made.state.activeLocation)).toBe(true);
  });
});
