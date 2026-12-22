import { describe, expect, it } from "vitest";

import { definePrinted, type PrintedCard } from "../../core/printed.ts";
import type { ReduceContext } from "../../engine/reduce.ts";
import { reduce } from "../../engine/reduce.ts";
import { expectOk } from "../../core/test-fixture.ts";
import { HERO, HERO2, idOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { hasResourceMatch } from "../../player/payments.ts";

// Rules: alep.devoted, alep.errata.devoted, rr.resource-match, rr.cost (data/rules/entries.json).
// Devoted on the player cards of Children of Eorl, on tables of Ambush at Erelas. Rammas Lookout (300014: Spirit, Gondor and Scout), Deeping Defender (300009: Lore, Rohan);
// the heroes are Ingold (300001: Leadership, Gondor Warrior), Celador (300002: Lore, Gondor Ranger Warrior), Thengel (300003: Spirit, Rohan Noble Warrior) and Herubrand (300004: Tactics, Rohan Warrior).
const EXTRA = ["300001", "300002", "300003", "300004", "300009", "300014"];
const LOOKOUT = "300014";
const DEFENDER = "300009";

// A table's cards are its own copy of the scenario's printed cards, so a test may change one.
function retag(ctx: ReduceContext, code: string, change: (printed: PrintedCard) => Partial<PrintedCard>): void {
  const printed = ctx.cards.get(code);
  if (!printed) throw new Error(`no printed card ${code}`);
  (ctx.cards as Map<string, PrintedCard>).set(code, definePrinted({ ...printed, ...change(printed) }));
}

// The two stand-in heroes are Fellowship heroes (ignored by Devoted), so the real heroes of a layout are the ones that count.
function table(heroes: readonly string[], hand: string) {
  const t = tableFromLayout("ambush-at-erelas", { heroes: heroes.map((code) => ({ code, seat: 0, resources: 3 })), hand: [hand], phase: "Planning" }, { extra: EXTRA });
  for (const stand of [HERO, HERO2]) retag(t.ctx, stand, () => ({ sphere: "fellowship", traits: [] }));
  return { ...t, card: idOf(t.state, hand) };
}

describe("Devoted (alep.devoted)", () => {
  it("needs no resource match while every hero shares a Trait with the card (Gondor on both)", () => {
    const t = table(["300001", "300002"], LOOKOUT);
    // Ingold is Leadership and Celador Lore: no hero has the Spirit icon Rammas Lookout needs.
    expect(hasResourceMatch(t.state, 0, "spirit", t.ctx)).toBe(false);
    expect(hasResourceMatch(t.state, 0, "spirit", t.ctx, t.card)).toBe(true);
  });

  it("the Trait shared need not be the same for each hero (Gondor on Ingold, Scout on Herubrand; neither has the Spirit icon, so only Devoted can pay)", () => {
    const t = table(["300001", "300004"], LOOKOUT);
    // Ingold shares Gondor, Herubrand (Rohan, Warrior) shares neither Gondor nor Scout: one hero without a shared Trait keeps the match.
    expect(hasResourceMatch(t.state, 0, "spirit", t.ctx, t.card)).toBe(false);
    // Give Herubrand the Scout Trait, the other Trait of the card: each hero shares one, not the same one.
    retag(t.ctx, "300004", () => ({ traits: ["Scout"] }));
    expect(hasResourceMatch(t.state, 0, "spirit", t.ctx)).toBe(false);
    expect(hasResourceMatch(t.state, 0, "spirit", t.ctx, t.card)).toBe(true);
  });

  it("the example of the rules sheet: an ally with the Gondor and Scout Traits is played if some heroes have Gondor and the rest have Scout", () => {
    const t = table(["300001", "300002"], LOOKOUT);
    // Celador has Ranger, not Scout: give the second hero the Scout Trait in its place of Gondor.
    retag(t.ctx, "300002", () => ({ traits: ["Scout"] }));
    expect(hasResourceMatch(t.state, 0, "spirit", t.ctx, t.card)).toBe(true);
  });

  it("keeps the resource match when one hero shares no Trait with the card (Rohan cards, one Gondor hero)", () => {
    const t = table(["300003", "300001"], DEFENDER);
    expect(hasResourceMatch(t.state, 0, "lore", t.ctx, t.card)).toBe(false);
  });

  it("ignores a Baggins or a Fellowship hero (the errata of 3 February 2022): the stand-ins share no Trait and the card is still played", () => {
    const t = table(["300003", "300004"], DEFENDER);
    expect(hasResourceMatch(t.state, 0, "lore", t.ctx, t.card)).toBe(true);
    // The same table with a non-Fellowship stand-in that shares nothing keeps the match.
    retag(t.ctx, HERO, () => ({ sphere: "leadership", traits: ["Hobbit"] }));
    expect(hasResourceMatch(t.state, 0, "lore", t.ctx, t.card)).toBe(false);
    retag(t.ctx, HERO, () => ({ sphere: "baggins", traits: ["Hobbit"] }));
    expect(hasResourceMatch(t.state, 0, "lore", t.ctx, t.card)).toBe(true);
  });

  it("ignores an objective hero too (alep.errata.devoted, 16 December 2026): a Fellowship-free objective hero sharing no Trait does not keep the match", () => {
    const t = table(["300003", "300004"], DEFENDER);
    retag(t.ctx, HERO, () => ({ type: "objective", typeName: "Objective Hero", sphere: undefined, traits: ["Hobbit"] }));
    expect(hasResourceMatch(t.state, 0, "lore", t.ctx, t.card)).toBe(true);
  });

  it("is not a free card: it is played by paying its printed cost with the resources of any hero", () => {
    const t = table(["300003", "300004"], DEFENDER);
    const thengel = idOf(t.state, "300003");
    const played = expectOk(reduce(t.state, { type: "PlayCard", cardId: t.card, payments: [{ heroId: thengel, amount: 2 }] }, t.ctx)).state;
    expect(played.cards[t.card]?.zone).toBe("play");
    expect(played.cards[thengel]?.resources).toBe(1);
    // Underpaying a Devoted card is still refused.
    const refused = reduce(t.state, { type: "PlayCard", cardId: t.card, payments: [{ heroId: thengel, amount: 1 }] }, t.ctx);
    expect(refused.ok).toBe(false);
  });

  it("does nothing for a card without the keyword: the same Rammas Lookout with no Devoted keeps its match", () => {
    const t = table(["300001", "300002"], LOOKOUT);
    expect(t.ctx.cards.get(LOOKOUT)?.keywords.devoted).toBe(true);
    retag(t.ctx, LOOKOUT, (printed) => ({ keywords: { ...printed.keywords, devoted: false } }));
    expect(hasResourceMatch(t.state, 0, "spirit", t.ctx, t.card)).toBe(false);
  });
});
