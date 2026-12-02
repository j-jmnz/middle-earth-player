// Rules: rr.travel, mec108.safe, rr.guarded, rr.cannot (data/rules/entries.json); ledger lines 904201:A:2, 904203:A:1, 904204:A:1, 904204:A:2, 904205:A:1, 904207:A:1, 904207:A:3.
// The Across the Ettenmoors Nightmare cards' costs and bars on traveling to a safe location, and the safe location the setup card guards, on tables built from data/ by the layout kit.
import { describe, expect, it } from "vitest";

import { travelBlocked, travelCostUnpayable } from "../../interpret/restrictions.ts";
import { grantedTravel } from "../grapple/travel.ts";
import { runInstruction } from "../../interpret/interpret.ts";
import { spawn } from "../../core/zones.ts";
import { flagged } from "../../core/state.ts";
import { drive, idOf, opened, send, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { noteProgressPlaced } from "../angmar/progress.ts";
import { heroLockedInDiscard } from "./pick.ts";

const table = (layout: Parameters<typeof tableFromLayout>[1] = {}) => tableFromLayout("across-the-ettenmoors", layout);
const SAFE = "10068";

describe("The extra Travel costs to a safe location", () => {
  it("904203:A:1, 904205:A:1 and 904207:A:1 add a step for each card in play that holds the marker, and only for a safe location", () => {
    const t = table({ staging: [SAFE, "904203", "904207", "f3"], engaged: ["904205"] });
    const safe = idOf(t.state, SAFE);
    const steps = grantedTravel(t.state, safe, t.ctx);
    expect(steps.map((step) => step.verb)).toEqual(["Pick", "SafeTravelCost", "SafeTravelCost", "EachPlayerSpends"]);
    expect(steps.filter((step) => step.verb === "SafeTravelCost").map((step) => (step.verb === "SafeTravelCost" ? step.cost : ""))).toEqual(["engage", "attack"]);
    expect(grantedTravel(t.state, idOf(t.state, "f3"), t.ctx)).toEqual([]);
    expect(grantedTravel(t.state, safe)).toEqual([]);
  });

  it("904203:A:1 a Serpent already engaged has paid its cost, and the resources of every copy of Vast Troll-fells are added", () => {
    const t = table({ staging: [SAFE, "904207", "904207"], engaged: ["904203"] });
    const steps = grantedTravel(t.state, idOf(t.state, SAFE), t.ctx);
    expect(steps).toEqual([{ verb: "EachPlayerSpends", amount: 2 }]);
  });

  it("904207:A:1 the players cannot travel to a safe location while a player has no resource to spend, and can with one", () => {
    const poor = table({ staging: [SAFE, "904207"], phase: "Travel", heroResources: 0 });
    expect(travelCostUnpayable(poor.state, poor.ctx, idOf(poor.state, SAFE))).toBe(true);
    const rich = table({ staging: [SAFE, "904207"], phase: "Travel", heroResources: 1 });
    expect(travelCostUnpayable(rich.state, rich.ctx, idOf(rich.state, SAFE))).toBe(false);
  });

  it("904203:A:1 the travel engages the Serpent with a player before the players arrive, and the safe location sends it back to the staging area", () => {
    const t = table({ staging: [SAFE, "904203"], phase: "Travel" });
    const serpent = idOf(t.state, "904203");
    const start = send(opened(t), { type: "Travel", locationId: idOf(t.state, SAFE) }, t.ctx);
    const done = drive(t, start, (state) => state.activeLocation != null);
    expect(done.state.activeLocation).toBe(idOf(t.state, SAFE));
    // It was engaged (the cost), and arriving sent it back to the staging area (the Safe keyword).
    expect(done.steps.some((step) => step.kind === "returnToStaging" && step.enemyId === serpent)).toBe(true);
    expect(done.state.cards[serpent]?.zone).toBe("staging");
  });

  it("904207:A:1 the travel takes a resource from each player before the players arrive at the safe location", () => {
    const t = table({ staging: [SAFE, "904207"], phase: "Travel", heroResources: 2 });
    const start = send(opened(t), { type: "Travel", locationId: idOf(t.state, SAFE) }, t.ctx);
    const done = drive(t, start, (state) => state.activeLocation != null);
    expect(done.state.activeLocation).toBe(idOf(t.state, SAFE));
    const left = [t.hero, t.hero2].reduce((sum, id) => sum + (done.state.cards[id]?.resources ?? 0), 0);
    expect(left).toBeLessThan(4);
  });
});

describe("Scavenging Stone-troll", () => {
  it("904204:A:1 bars travel to a safe location only while it has no damage", () => {
    const t = table({ staging: [SAFE, "904204", "f3"], phase: "Travel" });
    const safe = idOf(t.state, SAFE);
    expect(travelBlocked(opened(t).state, t.ctx, safe)).toBe(true);
    expect(travelBlocked(opened(t).state, t.ctx, idOf(t.state, "f3"))).toBe(false);
    const hurt = table({ staging: [SAFE, { code: "904204", damage: 1 }], phase: "Travel" });
    expect(travelBlocked(opened(hurt).state, hurt.ctx, idOf(hurt.state, SAFE))).toBe(false);
  });

  it("904204:A:2 keeps every card in a discard pile there while it is in the staging area, not only a hero", () => {
    const t = table({ staging: ["904204"] });
    const made = spawn(t.state, "ally", { zone: "discard", seat: 0 });
    const synced = opened(t, made.state).state;
    expect(flagged(synced, "table", "allDiscardsLocked")).toBe(true);
    expect(heroLockedInDiscard(synced, made.id, t.ctx)).toBe(true);
    const free = table();
    const other = spawn(free.state, "ally", { zone: "discard", seat: 0 });
    expect(heroLockedInDiscard(opened(free, other.state).state, other.id, free.ctx)).toBe(false);
  });
});

describe("The setup card's safe location", () => {
  it("904201:A:2 discards until a safe location, which joins the staging area guarded by the newest side quest", () => {
    const t = table({ staging: ["10081"], deck: ["f3", SAFE, "f0"] });
    const run = runInstruction(t.state, { verb: "DiscardUntilSafeGuard" }, { seat: 0, sourceId: null }, t.ctx, []);
    const safe = idOf(run, SAFE);
    const quest = idOf(run, "10081");
    expect(run.cards[safe]?.zone).toBe("staging");
    expect(run.cards[safe]?.attachments).toContain(quest);
    expect(run.cards[quest]?.guard).toBe(true);
    expect(run.encounterDiscard.map((id) => run.cards[id]?.code)).toEqual(["f3"]);
    expect(run.encounterDeck.map((id) => run.cards[id]?.code)).toEqual(["f0"]);
  });

  it("904201:A:2 leaves the safe location unguarded with no side quest, and stops at an empty deck with none", () => {
    const bare = table({ deck: ["f3", SAFE] });
    const run = runInstruction(bare.state, { verb: "DiscardUntilSafeGuard" }, { seat: 0, sourceId: null }, bare.ctx, []);
    expect(run.cards[idOf(run, SAFE)]?.zone).toBe("staging");
    expect(run.cards[idOf(run, SAFE)]?.attachments).toHaveLength(0);
    const none = table({ staging: ["10081"], deck: ["f3", "f0"] });
    const empty = runInstruction(none.state, { verb: "DiscardUntilSafeGuard" }, { seat: 0, sourceId: null }, none.ctx, []);
    expect(empty.encounterDeck).toHaveLength(0);
    expect(empty.encounterDiscard).toHaveLength(2);
  });
});

describe("The progress on side quests", () => {
  it("904207:A:3 the table notes the first progress placed on any side quest this round, once", () => {
    const t = table({ staging: ["10081"] });
    const quest = idOf(t.state, "10081");
    const none = { ...t.state, progressNoted: true as const };
    expect(flagged(none, "table", "sideQuestProgressPlaced")).toBe(false);
    const noted = noteProgressPlaced(none, quest, 2);
    expect(flagged(noted, "table", "sideQuestProgressPlaced")).toBe(true);
    expect(flagged(noted, quest, "progressPlacedHere")).toBe(true);
    expect(noteProgressPlaced(noted, quest, 1).modifiers).toHaveLength(noted.modifiers.length);
    expect(noteProgressPlaced({ ...t.state, progressNoted: undefined }, quest, 2).modifiers).toHaveLength(t.state.modifiers.length);
  });
});
