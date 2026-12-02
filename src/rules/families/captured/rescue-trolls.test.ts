// Rules: mec108.captured-cards, mec108.side-quests-in-play, rr.cannot, rr.effects, rr.player-elimination (data/rules/entries.json); ledger lines 904209:A:2, 904210:A:2, 904210:A:3, 904211:A:1, 904211:A:3.
// The Across the Ettenmoors Nightmare cards that take a hero out of play, attach to a side quest and bar the draw, on tables built from data/ by the layout kit.
import { describe, expect, it } from "vitest";

import { runInstruction } from "../../interpret/interpret.ts";
import { eliminateEmpties } from "../../core/eliminate.ts";
import { flagged } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { idOf, opened, resolveRecords, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { capturedUnder } from "./pile.ts";

const table = (layout: Parameters<typeof tableFromLayout>[1] = {}) => tableFromLayout("across-the-ettenmoors", layout);
const focus = (seat: number, sourceId: string | null = null) => ({ seat, sourceId });

describe("Rescue from the Trolls", () => {
  it("904211:A:1 puts the player's lowest-threat-cost hero under the card, out of play, and 904211:A:3 gives it back into play", () => {
    const t = table({ staging: ["904211"] });
    const quest = idOf(t.state, "904211");
    const taken = runInstruction(t.state, { verb: "CaptureLowestThreatHero" }, focus(0, quest), t.ctx, []);
    const under = capturedUnder(taken, quest);
    expect(under).toHaveLength(1);
    expect(taken.cards[under[0] ?? ""]?.zone).toBe("captured");
    expect(taken.seats[0].heroes).not.toContain(under[0]);
    const back = runInstruction(taken, { verb: "RescueUnder" }, focus(0, quest), t.ctx, []);
    expect(capturedUnder(back, quest)).toHaveLength(0);
    expect(back.cards[under[0] ?? ""]).toMatchObject({ zone: "heroes", controller: 0 });
    expect(back.pendingEvents?.filter((event) => event.trigger === "capturedRescued")).toHaveLength(1);
  });

  it("904211:A:1 a player with one hero left in play loses it from play and stays in the game, as the hero is captured", () => {
    const t = table({ staging: ["904211"] });
    expect(t.state.capture).toBeDefined();
    const quest = idOf(t.state, "904211");
    const alone = [t.hero2].reduce((state, id) => moveCard(state, id, { zone: "discard", seat: 0 }), t.state);
    const taken = runInstruction(alone, { verb: "CaptureLowestThreatHero" }, focus(0, quest), t.ctx, []);
    expect(capturedUnder(taken, quest).length).toBe(1);
    const bare = (taken.seats[0]?.heroes ?? []).reduce((state, id) => moveCard(state, id, { zone: "discard", seat: 0 }), taken);
    expect(eliminateEmpties(bare, []).seats[0].eliminated).toBe(false);
  });
});

describe("Barren and Desolate and Isolated", () => {
  it("904209:A:2 attaches to a side quest in the staging area that holds no copy, and to none when every one holds a copy", () => {
    const t = table({ staging: ["10081"] });
    const first = resolveRecords(t.state, t.ctx, "904209", "whenRevealed");
    const quest = idOf(first.state, "10081");
    expect(first.state.cards[first.id]).toMatchObject({ zone: "attached", host: quest });
    const second = resolveRecords(first.state, t.ctx, "904209", "whenRevealed");
    expect(second.state.cards[second.id]?.zone).not.toBe("attached");
  });

  it("904210:A:2 bars every player's card-effect draws while it is in play, and A:3's draw is one of them", () => {
    const t = table({ staging: ["904210"], hand: [], deckOf: ["ally", "ally"] });
    const synced = opened(t).state;
    expect(flagged(synced, "seat:0", "noCardDraw")).toBe(true);
    const quest = idOf(synced, "904210");
    const defeated = resolveRecords(synced, t.ctx, "904210", "forced", quest);
    expect(defeated.state.seats[0].hand.length).toBe(synced.seats[0].hand.length);
    // With no Isolated in play a draw by an effect draws the card.
    const free = table({ staging: ["f3"], hand: [], deckOf: ["ally", "ally"] });
    const drawn = runInstruction(opened(free).state, { verb: "Draw", amount: 1 }, focus(0), free.ctx, []);
    expect(drawn.seats[0].hand.length).toBe(1);
  });
});
