// Rules: rr.modifiers, rr.destroy, faq.lasting-effects (data/rules/entries.json); ledger lines 905704:A:2, 905502:A:2.
// The pieces the Hobbit Nightmare decks add to the shared engine: the stat condition `codeExhausted`, read each time the stat is read, and the flag `shufflesInsteadOfDestroyed`, which only the card that sets it holds.
import { describe, expect, it } from "vitest";

import { idOf, opened, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { modifiedStat } from "../../core/modified-stat.ts";
import { updateCard, type ScenarioState } from "../../core/state.ts";

const ID = "dungeons-deep-and-caverns-dim";
const RING = "131079";

describe("codeExhausted: a stat modifier that reads the named card's state each time the stat is read (905704:A:2)", () => {
  it("the bonus follows the Ring: +1 while it is ready, +3 instead once it is exhausted, and back when it readies, within the one attack", () => {
    const made = tableFromLayout(ID, { engaged: ["f3"], sagaHero: { resources: 0 }, attached: [{ code: RING, to: "131001" }] });
    const state = opened(made).state;
    const enemy = idOf(state, "f3");
    const ring = idOf(state, RING);
    const bonus = (is: boolean, amount: number) => ({ instanceId: enemy, sourceId: enemy, stat: "attack" as const, amount, until: "endOfAttack" as const, when: { kind: "codeExhausted" as const, code: RING, is } });
    const withBonus = { ...state, modifiers: [...state.modifiers, bonus(false, 1), bonus(true, 3)] };
    const read = (current: ScenarioState): number => modifiedStat(current, current.cards[enemy]!, "attack", made.ctx.cards);
    const printed = read(state);
    expect(read(withBonus) - printed).toBe(1);
    const exhausted = updateCard(withBonus, ring, { exhausted: true });
    expect(read(exhausted) - printed).toBe(3);
    expect(read(updateCard(exhausted, ring, { exhausted: false })) - printed).toBe(1);
  });

  it("with no card of that code in play neither bonus holds", () => {
    const made = tableFromLayout(ID, { engaged: ["f3"] });
    const state = opened(made).state;
    const enemy = idOf(state, "f3");
    const bonus = (is: boolean) => ({ instanceId: enemy, sourceId: enemy, stat: "attack" as const, amount: 3, until: "endOfAttack" as const, when: { kind: "codeExhausted" as const, code: RING, is } });
    const withBonus = { ...state, modifiers: [...state.modifiers, bonus(true), bonus(false)] };
    expect(modifiedStat(withBonus, withBonus.cards[enemy]!, "attack", made.ctx.cards)).toBe(modifiedStat(state, state.cards[enemy]!, "attack", made.ctx.cards));
  });
});
