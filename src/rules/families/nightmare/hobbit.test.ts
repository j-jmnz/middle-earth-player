// Rules: rr.when, rr.effects, rr.travel, rr.play-and-put-into-play, rr.attacks-outside-the-combat-phase (data/rules/entries.json); ledger lines 906001:A:2, 906001:A:3, 906005:A:2, 905904:A:1, 905906:A:2. The pieces the Hobbit Nightmare decks add to the nightmare, armies and south families.
import { describe, expect, it } from "vitest";

import { flagged } from "../../core/state.ts";
import { holds } from "../../interpret/conditions.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { runInstruction } from "../../interpret/interpret.ts";
import { travelCostUnpayable } from "../../interpret/restrictions.ts";
import { settle } from "../../engine/machine.ts";
import { idOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";

const FIVE_ARMIES = "the-battle-of-five-armies";
const STAGE_4 = "132078";
const STAGE_5 = "132079";
const remove = (amount: number) => ({ verb: "RemoveProgressFromQuest" as const, amount });

describe("the setup card takes a removal of progress at stage 5b (906001:A:2, 906001:A:3)", () => {
  it("holds the flag only while stage 5b is the current stage, and places 1 progress on the setup card for each removal instruction, whatever the amount", () => {
    const made = tableFromLayout(FIVE_ARMIES, { stage: STAGE_5, nightmare: "906001" });
    const card = idOf(made.state, "906001");
    let state = syncConstants(made.state, made.ctx);
    expect(flagged(state, card, "progressRemovalToSelf")).toBe(true);
    state = runInstruction(state, remove(2), { seat: 0, sourceId: null }, made.ctx, []);
    state = runInstruction(state, { verb: "RemoveProgressFromStages", amount: 1 }, { seat: 0, sourceId: null }, made.ctx, []);
    state = runInstruction(state, { verb: "RemoveAllQuestProgress" }, { seat: 0, sourceId: null }, made.ctx, []);
    expect(state.cards[card]?.progress).toBe(3);
  });

  it("leaves the removal alone at the other stages", () => {
    const made = tableFromLayout(FIVE_ARMIES, { stage: STAGE_4, nightmare: "906001", progress: 3 });
    const card = idOf(made.state, "906001");
    const state = runInstruction(syncConstants(made.state, made.ctx), remove(2), { seat: 0, sourceId: null }, made.ctx, []);
    expect(state.cards[card]?.progress).toBe(0);
    expect(state.cards[state.questStage ?? ""]?.progress).toBe(1);
  });

  it("loses the game at X progress: 5 with 1 player, 7 with 2 players", () => {
    for (const [seats, losing] of [[1, 5], [2, 7]] as const) {
      const made = tableFromLayout(FIVE_ARMIES, { stage: STAGE_5, nightmare: "906001", seats });
      let state = syncConstants(made.state, made.ctx);
      for (let removed = 1; removed < losing; removed += 1) {
        state = settle({ ...runInstruction(state, remove(1), { seat: 0, sourceId: null }, made.ctx, []), window: null }, made.ctx, []);
        expect(state.lost, `${seats} players, ${removed} progress`).toBeFalsy();
      }
      state = settle({ ...runInstruction(state, remove(1), { seat: 0, sourceId: null }, made.ctx, []), window: null }, made.ctx, []);
      expect(state.lost).toBe(true);
    }
  });
});

describe("Embattled Valley's Travel cost (906005:A:2)", () => {
  it("cannot be paid with fewer ready characters than the quest stages with no progress", () => {
    const made = tableFromLayout(FIVE_ARMIES, { stage: STAGE_5, staging: ["906005"] });
    const valley = idOf(made.state, "906005");
    expect(travelCostUnpayable(made.state, made.ctx, valley)).toBe(false);
    const tired = Object.fromEntries(Object.entries(made.state.cards).map(([id, card]) => [id, card.zone === "heroes" ? { ...card, exhausted: true } : card]));
    expect(travelCostUnpayable({ ...made.state, cards: tired }, made.ctx, valley)).toBe(true);
  });
});

describe("the condition playedAllyThisPhase (905904:A:1)", () => {
  it("holds for a player who played an ally in the Planning phase of this round, and for no other player or round", () => {
    const made = tableFromLayout("the-lonely-mountain", { stage: "132072" }, { extra: ["01016"] });
    const scope = { actor: 0, sourceId: null, returned: 0 };
    const played = (seat: number, round: number) => ({ ...made.state, round: 3, played: [{ id: "x", code: "01016", seat, round }] });
    expect(holds(played(0, 3), { kind: "playedAllyThisPhase" }, scope, made.ctx)).toBe(true);
    expect(holds(played(1, 3), { kind: "playedAllyThisPhase" }, scope, made.ctx)).toBe(false);
    expect(holds(played(0, 2), { kind: "playedAllyThisPhase" }, scope, made.ctx)).toBe(false);
    expect(holds({ ...made.state, round: 3 }, { kind: "playedAllyThisPhase" }, scope, made.ctx)).toBe(false);
  });
});

describe("AttackFromStaging with noShadow (905906:A:2)", () => {
  it("makes the attack from the staging area with no shadow card dealt, and deals one without the flag", () => {
    const made = tableFromLayout("the-lonely-mountain", { stage: "132072", staging: ["132040"], deck: ["132042", "132042"] });
    const dragon = idOf(made.state, "132040");
    const attack = (noShadow: boolean) =>
      runInstruction(made.state, noShadow ? { verb: "AttackFromStaging", target: "self", noShadow: true } : { verb: "AttackFromStaging", target: "self" }, { seat: 0, sourceId: dragon }, made.ctx, []);
    expect(attack(true).cards[dragon]?.shadowId).toBeFalsy();
    expect(attack(false).cards[dragon]?.shadowId).toBeTruthy();
  });
});
