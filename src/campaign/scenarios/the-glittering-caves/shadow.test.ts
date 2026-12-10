// Rules: rr.shadow-effects, rr.combat-phase, faq.additional-attacks, rr.cost, alep.caves-movement, alep.caves-movement (data/rules/entries.json); ledger lines 304112:B:2, 304114:A:3, 304116:A:3, 304133:A:1, 304139:A:1
import { describe, expect } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { cardHasShadowEffect, discardShadowOf } from "../../../rules/combat/shadow.ts";
import { moveCard, shadowCards } from "../../../rules/core/zones.ts";
import { flagged } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { runInstruction } from "../../../rules/interpret/interpret.ts";
import { attack, resolve } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { costIncrease } from "../../../rules/player/cost-rules.ts";
import { fight, idOf, opened, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// The shadow effects and the cave constants that change an attack or a cost, played on a table from the scene kit. The stand-in enemy f3 has Attack 1 and the first hero is the undefended target, so the damage on dh1 is the enemy's whole attack.
const damageAfter = (layout: Layout, shadow: string, effects: typeof EFFECTS): number => {
  const done = playedLayout("the-glittering-caves", { stage: "304142", engaged: ["f3"], ...layout }, attack("f3", { shadow, undefended: true }), effects);
  return done.run.state.cards[idOf(done.run.state, "dh1")]?.damage ?? 0;
};

describe("shadow cards that change how many cards are dealt or how many attacks are made", () => {
  lineSpec("304114:A:3", "Small Stream's shadow gives +1 Attack and deals another shadow card to a player that did not move this round, and only the +1 to one that did", (effects) => {
    // Radiant Caverns' shadow adds 1 Attack for each shadow card dealt: with the second card it is 1 + 1 + 2, without it 1 + 1.
    expect(damageAfter({ deck: ["304122", "f0", "f0"], caves: { at: ["304130"] } }, "304114", effects)).toBe(4);
    expect(damageAfter({ deck: ["304122", "f0", "f0"], caves: { at: ["304130"], movedThisRound: [0] } }, "304114", effects)).toBe(2);
  });

  lineSpec("304116:A:3", "Alluring Paths' shadow makes the attacking enemy attack again after this one against a player that did not move this round, and not against one that did", (effects) => {
    expect(damageAfter({ caves: { at: ["304130"] } }, "304116", effects)).toBe(2);
    expect(damageAfter({ caves: { at: ["304130"], movedThisRound: [0] } }, "304116", effects)).toBe(1);
  });

  lineSpec("304139:A:1", "while the player is at the Cave Opening-side cave an engaged enemy is dealt an additional shadow card when it attacks, and not elsewhere", (effects) => {
    // Radiant Caverns again: one shadow card is 1 + 1, two are 1 + 2 + 2 once both resolve (the extra card is a plain card here, so 1 + 2).
    expect(damageAfter({ deck: ["f0", "f0", "f0"], caves: { at: ["304139"] } }, "304122", effects)).toBe(3);
    expect(damageAfter({ deck: ["f0", "f0", "f0"], caves: { at: ["304130"] } }, "304122", effects)).toBe(2);
    // Helm attacks from the staging area: he is not engaged with the player, so he is dealt his one shadow card and no more.
    const made = tableFromLayout("the-glittering-caves", { stage: "304142", phase: "Combat", staging: ["304112"], deck: ["f0", "f0", "f0", "f0", "f0"], caves: { at: ["304139"], helm: "304139" } } as Layout, { effects });
    const done = fight(made, opened(made), (state) => state.round > 0 || (state.phase === "Refresh" && state.pendingAttack == null && state.stack.length === 0 && state.window?.kind !== "defense"));
    expect(done.state.encounterDeck).toHaveLength(4);
  });
});

describe("Helm Hammerhand's Stalking side B", () => {
  lineSpec("304112:B:2", "a Dunland enemy dealt to Helm as a shadow card has its shadow effect canceled and he is dealt another shadow card", (effects) => {
    const done = playedLayout("the-glittering-caves", { stage: "304143", staging: ["304112"], setAside: ["304111"], deck: ["300033", "f0", "f0"], caves: { at: ["304130"] } }, resolve("304111", "whenRevealed", "304111"), effects);
    const { state } = done.run;
    const helm = idOf(state, "304112");
    const dealt = settle(runInstruction({ ...state, window: null }, { verb: "DealShadowInPlay", target: "self" }, { seat: 0, sourceId: helm }, done.table.ctx, []), done.table.ctx, []);
    expect(shadowCards(dealt.cards[helm])).toHaveLength(2);
    expect(flagged(dealt, idOf(dealt, "300033"), "shadowCanceled")).toBe(true);
    // The cancel ends when the card leaves the shadow zone: discarded, the Dunland enemy is no longer canceled, and a later deal of it to an enemy resolves its shadow effect.
    const discarded = discardShadowOf(dealt, helm);
    expect(discarded.cards[idOf(discarded, "300033")]?.zone).toBe("encounterDiscard");
    expect(flagged(discarded, idOf(discarded, "300033"), "shadowCanceled")).toBe(false);
    // Dealt again, from the encounter discard pile back to a shadow zone (a reshuffled deck), the card's shadow effect resolves.
    const redealt = moveCard(discarded, idOf(discarded, "300033"), { zone: "shadow", enemyId: helm });
    // The Chieftain prints no shadow effect, so a stand-in record gives it one: the flag alone decided whether it resolved.
    const withEffect = { ...done.table.ctx, effects: [...done.table.ctx.effects, { id: "300033:shadow:1", cardCode: "300033", lines: [], timing: "shadow", instructions: [] } as never] };
    expect(cardHasShadowEffect(dealt, idOf(dealt, "300033"), withEffect)).toBe(false);
    expect(cardHasShadowEffect(redealt, idOf(redealt, "300033"), withEffect)).toBe(true);
    // Any way out of the shadow zone ends it, the DiscardShadow verb's plain move included.
    const other = moveCard(dealt, idOf(dealt, "300033"), { zone: "encounterDiscard" });
    expect(flagged(other, idOf(other, "300033"), "shadowCanceled")).toBe(false);
  });
});

describe("Jewelled Cavern", () => {
  lineSpec("304133:A:1", "a card a player at this cave plays costs 1 additional resource, and one a player elsewhere plays costs no more", (effects) => {
    const extra = (at: string): number => {
      const made = tableFromLayout("the-glittering-caves", { stage: "304142", phase: "Planning", hand: ["ally"], heroResources: 1, caves: { at: [at] } } as Layout, { effects });
      return costIncrease(made.state, idOf(made.state, "ally"), 0, made.ctx);
    };
    expect(extra("304130")).toBe(0);
    expect(extra("304133")).toBe(1);
  });
});
