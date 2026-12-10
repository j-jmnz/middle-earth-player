// Rules: rr.forced, rr.damage, rr.limits, rr.cannot, rr.victory, rr.player-elimination, rr.threat-elimination-level (data/rules/entries.json); ledger lines 306209:B:2, 306209:B:3, 306194:A:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Setup and the stages).
import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { drive, finish, idOf, idsOf, legalIntents, run, send, type Layout } from "../../../../test/harness/scene-kit.ts";
import { endRound } from "../../../../test/harness/player-table.ts";
import { damageOf, isenTable } from "../../../../test/scenarios/blood-in-the-isen/moments.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { playerCardEffectCanChoose } from "../../../rules/core/keywords.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

// Stage 3 and the ways the game ends, played with the records of the scenario: the damage a lowered threat brings, Grimrede's cap on it, the stage that cannot be defeated while Ealdwulf lives, the win when he is destroyed, and the losses.
const STAGE_3 = { stage: "306209", side: "B", play: ["ally"], threat: [30, 30] } as const satisfies Layout;
const lower = (t: ReturnType<typeof isenTable>, amount: number): ScenarioState => finish({ state: run(t, t.state, { verb: "LowerThreat", amount, who: "actor" }, { sourceId: idOf(t.state, "ally") }), steps: [] }, t.ctx).state;

describe("The Flight of Ealdwulf, a lowered threat", () => {
  lineSpec("306209:B:2", "a card effect that lowers a player's threat by 2 assigns 2 damage to that player's characters: the amount is the threat that went down", (effects) => {
    const out = lower(isenTable(STAGE_3, effects), 2);
    expect(out.seats[0]?.threat).toBe(28);
    expect(Object.values(out.cards).reduce((sum, card) => sum + card.damage, 0)).toBe(2);
  });

  lineSpec("306209:B:2", "with Grimrede in play no player's threat goes down by more than 1 a round, so a lowering of 3 assigns 1 damage, and a second lowering the same round assigns none", (effects) => {
    const t = isenTable({ ...STAGE_3, staging: ["306194"] }, effects);
    const once = lower(t, 3);
    expect(once.seats[0]?.threat, "capped at 1").toBe(29);
    expect(Object.values(once.cards).reduce((sum, card) => sum + card.damage, 0), "1 damage for the 1 that went down").toBe(1);
    const again = lower({ ...t, state: once }, 3);
    expect(again.seats[0]?.threat, "no allowance is left this round").toBe(29);
    expect(Object.values(again.cards).reduce((sum, card) => sum + card.damage, 0), "no further damage").toBe(1);
  });
});

describe("306194:A:1 Grimrede's cap on lowering threat", () => {
  lineSpec("306194:A:1", "no player's threat is reduced by more than 1 a round: the first lowering of 3 takes 1, a second use the same round takes none, and the allowance returns in the next round", (effects) => {
    const t = isenTable({ stage: "306208", side: "B", play: ["ally"], threat: [30, 30], staging: ["306194"] }, effects);
    const once = run(t, t.state, { verb: "LowerThreat", amount: 3, who: "actor" }, { sourceId: idOf(t.state, "ally") });
    expect(once.seats[0]?.threat).toBe(29);
    const twice = run(t, once, { verb: "LowerThreat", amount: 3, who: "actor" }, { sourceId: idOf(t.state, "ally") });
    expect(twice.seats[0]?.threat, "second use, the same round").toBe(29);
    // The round ends for real: the tally of the round is cleared and the cap allows 1 again.
    const next = endRound(twice, { state: twice, ctx: t.ctx, ids: {} }).state;
    const third = run(t, next, { verb: "LowerThreat", amount: 3, who: "actor" }, { sourceId: idOf(t.state, "ally") });
    expect(third.seats[0]?.threat, "again in the next round").toBe(28);
  });

  it("306194:A:1 Grimrede is immune to player card effects: a player card effect cannot choose him", () => {
    const t = isenTable({ stage: "306208", side: "B", engaged: [{ code: "306194", seat: 0 }] });
    expect(playerCardEffectCanChoose(printedOf(t.ctx.cards, "306194"))).toBe(false);
  });
});

describe("The Flight of Ealdwulf, the end of the game", () => {
  // Ealdwulf (8 hit points, defense 4) is engaged with the player in the player attack step; the two heroes (2 each) and three allies (1 each) attack for 7, which is 3 damage past his defense.
  const attacked = (effects: readonly Effect[], damage: number) => {
    const t = isenTable({ stage: "306209", side: "B", phase: "PlayerAttacks", seats: 1, play: ["ally", "ally", "ally"], engaged: [{ code: "306192", seat: 0, damage }] }, effects);
    const first = send({ state: t.state, steps: [] }, { type: "DeclareAttackers", enemyId: idOf(t.state, "306192"), attackerIds: [...(t.state.seats[0]?.heroes ?? []), ...idsOf(t.state, "ally")] }, t.ctx);
    return { t, out: drive(t, first, (state) => state.lost || state.stageCleared || state.window?.kind === "playerAttack") };
  };

  lineSpec("306209:B:3", "the stage cannot be defeated while Ealdwulf is in play: full of quest points it stays, and his destruction wins the game at once", (effects) => {
    const t = isenTable({ stage: "306209", side: "B", progress: 99, staging: ["306192"] }, effects);
    const settled = finish({ state: run(t, t.state, { verb: "DamageCard", amount: 0, target: "self" }, { sourceId: idOf(t.state, "306192") }), steps: [] }, t.ctx).state;
    expect(settled.stageCleared, "full of quest points with Ealdwulf in play").toBe(false);
    const { out } = attacked(effects, 5);
    expect(out.state.cards[idOf(out.state, "306192")]?.zone, "destroyed by the attack").not.toBe("engaged");
    expect(out.state.stageCleared).toBe(true);
    expect(out.state.lost).toBe(false);
  });

  it("306209:B:3 the win leaves no legal intent", () => {
    const { t, out } = attacked(EFFECTS, 5);
    expect(out.state.stageCleared).toBe(true);
    expect(legalIntents(out.state, t.ctx)).toEqual([]);
  });

  it("306209:B:3 an attack that leaves Ealdwulf alive does not win: 4 damage and 3 more leaves him with 1 hit point", () => {
    const { t, out } = attacked(EFFECTS, 4);
    expect(damageOf(out.state, "306192")).toBe(7);
    expect(out.state.stageCleared).toBe(false);
    expect(t.state.stageCleared).toBe(false);
  });
});

describe("The ways to lose", () => {
  it("a player at 50 threat is eliminated at the end of the raising and the game is lost and leaves no legal intent", () => {
    const t = isenTable({ stage: "306207", side: "A", phase: "Quest", seats: 1, threat: [49, 49] });
    const out = run(t, t.state, { verb: "RaiseThreat", amount: 1 });
    expect(out.lost).toBe(true);
    expect(legalIntents(out, t.ctx)).toEqual([]);
  });

  it("every hero destroyed loses the game and leaves no legal intent", () => {
    const t = isenTable({ stage: "306207", side: "A", seats: 1 });
    let state = t.state;
    for (const hero of t.state.seats[0]?.heroes ?? []) state = run(t, state, { verb: "DamageCard", amount: 99, target: "self" }, { sourceId: hero });
    expect(state.lost).toBe(true);
    expect(legalIntents(state, t.ctx)).toEqual([]);
  });
});
