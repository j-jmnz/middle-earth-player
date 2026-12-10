// Rules: alep.caves-movement, alep.caves-adjacent-connected, rr.travel, rr.cost, rr.action, rr.forced, rr.limits, rr.engagement-check, rr.combat-phase (data/rules/entries.json); ledger lines 304142:B:2, 304143:B:2, 304111:A:1, 304113:A:1, 304114:A:1, 304114:A:2, 304118:A:1 (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { atTravel, takeAction, triggersOf } from "../../../../test/harness/caves/travel-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fight, idOf, legalIntents, opened, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { checkCost } from "../../../rules/families/costs/stats.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

// The moves of the players' tokens: the Travel Action of each stage (the progress is a cost, the cave reached is the player's pick), the Horn that bars them, Lurking Ghûl and Small Stream. Real intents in the Travel phase's action window.
// The default map has Fork (304130) top left with a path to Dead End (304131) and Vast Cave (304134); Vast Cave to Crossroads (304135), which raises threat by 3 after a move. Each test starts its title with the line id it covers.
const caveId = (state: ScenarioState, code: string): string => idOf(state, code);
const tokenAt = (state: ScenarioState, seat = 0): string | null | undefined => state.caves?.at[seat];
const moves = (steps: readonly { kind: string }[]): number => steps.filter((step) => step.kind === "caveMove").length;

describe("the Travel Action of a stage (304142:action:1 and 304143:action:1 again and again, the second use after the first)", () => {
  const twice = (stage: string, effects: readonly Effect[]): void => {
    const at = atTravel({ stage, caves: { at: ["304130"], progress: { "304130": 4, "304134": 4 } } }, effects);
    const first = takeAction(at, stage, [idOf(at.run.state, "304134")]);
    expect(tokenAt(first.state)).toBe(caveId(first.state, "304134"));
    expect(first.state.cards[caveId(first.state, "304130")]?.progress).toBe(0);
    expect(moves(first.steps)).toBe(1);
    // The second use, with the 4 progress of the cave reached: Crossroads is next to Vast Cave, and its Forced effect raises threat by 3.
    const second = takeAction({ ...at, run: first }, stage, [idOf(first.state, "304135")]);
    expect(tokenAt(second.state)).toBe(caveId(second.state, "304135"));
    expect(second.state.cards[caveId(second.state, "304134")]?.progress).toBe(0);
    expect(second.state.seats[0]?.threat).toBe(31);
    expect(moves(second.steps)).toBe(2);
    expect(flagged(second.state, "seat:0", "movedThisRound")).toBe(true);
  };
  const title = "any player removes 4 progress from their cave to move to a connected cave, again and again: two uses in a row, the second from the cave reached, each leaves a step in the log";
  lineSpec("304142:B:2", title, (effects) => twice("304142", effects));
  lineSpec("304143:B:2", title, (effects) => twice("304143", effects));

  lineSpec("304142:B:2", "it is not offered with fewer than 4 progress on the player's cave", (effects) => {
    expect(triggersOf(atTravel({ stage: "304142", caves: { at: ["304130"], progress: { "304130": 4 } } }, effects), "304142")).toHaveLength(1);
    expect(triggersOf(atTravel({ stage: "304142", caves: { at: ["304130"], progress: { "304130": 3 } } }, effects), "304142")).toHaveLength(0);
  });

  lineSpec("304111:A:1", "Helm's Horn in play bars every move: the stage's Travel Action is not offered while it is in the staging area", (effects) => {
    const layout: Layout = { stage: "304143", caves: { at: ["304130"], progress: { "304130": 4 } } };
    expect(triggersOf(atTravel(layout, effects), "304143")).toHaveLength(1);
    expect(triggersOf(atTravel({ ...layout, staging: ["304111"] }, effects), "304143")).toHaveLength(0);
  });
});

describe("Lurking Ghûl (304113:forced:1 once a round: a second move, and again the next round)", () => {
  lineSpec("304113:A:1", "in the staging area it attacks the player who moved, once each round: a second move in the same round draws no attack, and it attacks again the next round", (effects) => {
    const layout: Layout = { stage: "304142", staging: ["304113"], deck: ["f0", "f0", "f0", "f0"], caves: { at: ["304130"], progress: { "304130": 8, "304134": 4 } } };
    const at = atTravel(layout, effects);
    const first = fight(at.made, takeAction(at, "304142", [idOf(at.run.state, "304134")]), (state) => state.pendingAttack == null && state.window?.kind !== "defense" && state.stack.length === 0);
    const hurt = (state: ScenarioState): number => state.cards[idOf(state, "dh1")]?.damage ?? 0;
    expect(hurt(first.state)).toBeGreaterThan(0);
    // The second move of the round (back to Fork needs the progress of Vast Cave, 4): no attack again, the damage stays.
    const again = takeAction({ ...at, run: first }, "304142", [idOf(first.state, "304130")]);
    expect(again.state.pendingAttack).toBeFalsy();
    expect(hurt(again.state)).toBe(hurt(first.state));
    // The next round's Travel phase, after a real reset (the round passes through its phases): the limit is spent no more, and the move draws the attack again.
    const next = fight(at.made, again, (state) => state.round === 1 && state.phase === "Travel");
    expect([next.state.round, next.state.phase, next.state.pendingAttack != null]).toEqual([1, "Travel", false]);
    const ready = { ...next, state: { ...next.state, window: { kind: "pass" } as never, mode: "travel" as const } };
    const third = fight(at.made, takeAction({ ...at, run: ready }, "304142", [idOf(next.state, "304131")]), (state) => state.pendingAttack == null && state.window?.kind !== "defense" && state.stack.length === 0);
    expect(hurt(third.state)).toBeGreaterThan(hurt(ready.state));
  });
});

describe("Small Stream", () => {
  lineSpec("304114:A:1", "the players cannot travel to it while a player has no card in hand, and can with a card in each hand", (effects) => {
    const travelTo = (hand: Layout["hand"]): boolean => {
      const made = tableFromLayout("the-glittering-caves", { stage: "304142", phase: "Travel", staging: ["304114"], hand, caves: {} }, { effects });
      return legalIntents(opened(made).state, made.ctx).some((intent) => intent.type === "Travel");
    };
    expect(travelTo(["event"])).toBe(true);
    expect(travelTo([])).toBe(false);
  });

  lineSpec("304114:A:2", "from the victory display a player at a Stream cave removes it from the game to move to an adjacent cave, connected or not, and not while the Horn bars moves", (effects) => {
    // Tunnel (304132) has the trait Stream; Dark Pit (304136) lies below it with no path between them.
    const layout: Layout = { stage: "304142", victory: ["304114"], caves: { at: ["304132"] } };
    const at = atTravel(layout, effects);
    const done = takeAction(at, "304114", [idOf(at.run.state, "304136")]);
    expect(tokenAt(done.state)).toBe(caveId(done.state, "304136"));
    expect(done.state.cards[idOf(done.state, "304114")]?.zone).toBe("removed");
    expect(triggersOf(atTravel({ ...layout, staging: ["304111"] }, effects), "304114")).toHaveLength(0);
    expect(triggersOf(atTravel({ ...layout, caves: { at: ["304130"] } }, effects), "304114")).toHaveLength(0);
  });
});

describe("Forgotten Shade", () => {
  // The engagement cost the enemy checks against the first seat's threat (45 printed, 28 threat), on a table with the player's mark as the layout leaves it.
  const cost = (effects: readonly Effect[], moved: readonly number[]): number | null => {
    const made = tableFromLayout("the-glittering-caves", { stage: "304142", phase: "Encounter", staging: ["304118"], caves: { at: ["304130"], movedThisRound: moved } }, { effects });
    const state = syncConstants(made.state, made.ctx);
    return checkCost(state, state.cards[idOf(state, "304118")]!, 0, made.cards);
  };
  lineSpec("304118:A:1", "engagement checks against a player whose token has not moved this round are made at 45 less 30, and at 45 against a player who moved", (effects) => {
    expect(cost(effects, [])).toBe(15);
    expect(cost(effects, [0])).toBe(45);
  });
});

describe("Dead End", () => {
  const draws = (effects: readonly Effect[], cave: string, seat: number): boolean => {
    const made = tableFromLayout("the-glittering-caves", { stage: "304142", seats: 2, caves: { at: [cave, "304130"] } } as Layout, { effects });
    return flagged(syncConstants(made.state, made.ctx), `seat:${seat}`, "cannotDraw");
  };
  lineSpec("304131:A:1", "only a player whose token is at this cave cannot draw cards: the other player draws as usual", (effects) => {
    expect(draws(effects, "304131", 0)).toBe(true);
    expect(draws(effects, "304131", 1)).toBe(false);
    expect(draws(effects, "304132", 0)).toBe(false);
  });
});
