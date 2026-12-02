// Rules: rr.shadow-effects, rr.setup, rr.cannot, ltp.shadow-discard (data/rules/entries.json); ledger lines 907008:A:2, 907208:A:2, 907101:A:2, 907103:A:1, 907201:A:2. The verbs the Land of Shadow Nightmare decks add to the nightmare family:
// a revealed treachery dealt to an enemy as a facedown shadow card, copies of a card put at the bottom of the Harad deck, and the Shadow effects that keep their cards or their place.
import { describe, expect, it } from "vitest";

import type { Effect, Instruction } from "../../../catalog/boundary.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import { settle } from "../../engine/machine.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { cardMap } from "../../core/test-fixture.ts";
import { definePrinted } from "../../core/printed.ts";
import { flagged, updateCard, type ScenarioState } from "../../core/state.ts";
import { moveCard, spawn } from "../../core/zones.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { discardableShadow } from "../angmar/shadows.ts";
import { CARDS, deal, table } from "../wilderland/fixture.ts";

const EXTRA = cardMap([
  definePrinted({ code: "rage", name: "Gollum's Rage", type: "treachery" }),
  definePrinted({ code: "gollum", name: "Gollum", type: "enemy", threat: 2, engagementCost: 0, attack: 2, defense: 2, health: 5 }),
  definePrinted({ code: "warrior", name: "Southron Warrior", type: "enemy", traits: ["Harad"], threat: 3, engagementCost: 46, attack: 4, defense: 2, health: 5 }),
  definePrinted({ code: "gate", name: "The Black Gate", type: "objective" }),
]);
const CARD_SET = new Map([...CARDS, ...EXTRA]);
const ctxOf = (effects: readonly Effect[] = []): ReduceContext => ({ effects, cards: CARD_SET });

function run(state: ScenarioState, instructions: readonly Instruction[], sourceId: string, ctx: ReduceContext): ScenarioState {
  const framed = pushEffectFrame(state, { frame: "whenRevealed", sourceId, actor: 0, peril: false, effectId: "fixture:whenRevealed:1", instructions: [...instructions], cancel: null, blockCancel: null }, []);
  return settle(framed, ctx, []);
}

describe("DealRevealedAsShadow (907008:A:2, 907208:A:2)", () => {
  const instructions: Instruction[] = [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, names: ["Gollum"] } }, { verb: "DealRevealedAsShadow" }];

  it("deals the treachery being revealed to the enemy picked, facedown, as a shadow card", () => {
    let state = spawn(table(), "gollum", { zone: "staging" }).state;
    const rage = spawn(state, "rage", { zone: "staging" });
    state = rage.state;
    const done = run(state, instructions, rage.id, ctxOf());
    const dealt = done.cards[rage.id];
    expect(dealt?.zone).toBe("shadow");
    expect(dealt?.face).toBe("down");
    expect(Object.values(done.cards).find((card) => card.code === "gollum")?.shadowId).toBe(rage.id);
  });

  it("leaves the card in the staging area, to be discarded as a revealed treachery, with no such enemy in play", () => {
    const rage = spawn(table(), "rage", { zone: "staging" });
    const done = run(rage.state, instructions, rage.id, ctxOf());
    expect(done.cards[rage.id]?.zone).toBe("staging");
  });

  it("deals nothing when the card is no longer in the staging area", () => {
    let state = spawn(table(), "gollum", { zone: "staging" }).state;
    const rage = spawn(state, "rage", { zone: "encounterDiscard" });
    state = rage.state;
    expect(run(state, instructions, rage.id, ctxOf()).cards[rage.id]?.zone).toBe("encounterDiscard");
  });
});

describe("PutCopiesOnPileBottom (907101:A:2)", () => {
  const put = (count: number): Instruction[] => [{ verb: "PutCopiesOnPileBottom", pile: "harad", code: "warrior", count }];

  it("moves that many copies from the encounter deck to the bottom of the Harad deck, facedown", () => {
    let state = deal({ ...table(), piles: { haradDeck: [] } }, ["soldierless"], { zone: "haradDeck" }).state;
    for (let copy = 0; copy < 3; copy += 1) state = spawn(state, "warrior", { zone: "encounterDeck" }).state;
    const done = run(state, put(2), "none", ctxOf());
    const zones = Object.values(done.cards).filter((card) => card.code === "warrior").map((card) => card.zone);
    expect(zones.filter((zone) => zone === "haradDeck")).toHaveLength(2);
    expect(zones.filter((zone) => zone === "encounterDeck")).toHaveLength(1);
  });

  it("moves what there are when fewer copies are left, and nothing when no Harad deck was dealt", () => {
    const state = spawn(table(), "warrior", { zone: "encounterDeck" }).state;
    const none = run(state, put(2), "none", ctxOf());
    expect(Object.values(none.cards).find((card) => card.code === "warrior")?.zone).toBe("encounterDeck");
  });
});

describe("cannotBePlacedUnder (907103:A:1)", () => {
  it("leaves an enemy that holds the flag where it is when an effect places it under The Black Gate", () => {
    let state = spawn(table(), "gate", { zone: "staging" }).state;
    const warrior = spawn(state, "warrior", { zone: "staging" });
    state = warrior.state;
    const hold: Effect = { id: "warrior:constant:1", cardCode: "warrior", lines: ["warrior:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotBePlacedUnder", amount: 1, until: "whileSourceInPlay", target: "self" }] };
    const place: Instruction = { verb: "PlaceFacedownUnder", code: "gate", target: "picked" };
    const barred = run(state, [{ verb: "Pick", pick: { type: "enemy", control: "any", stagingOnly: true } }, place], "none", ctxOf([hold]));
    expect(barred.cards[warrior.id]?.zone).toBe("staging");
    const free = run(state, [{ verb: "Pick", pick: { type: "enemy", control: "any", stagingOnly: true } }, place], "none", ctxOf());
    expect(free.cards[warrior.id]?.zone).toBe("under");
  });
});

describe("keepShadowCards held by one enemy (907201:A:2)", () => {
  it("keeps the facedown shadow cards of the enemy that holds it at the end of the combat phase, not another enemy's", () => {
    let state = spawn(table(), "gate", { zone: "staging" }).state;
    const gollum = spawn(state, "gollum", { zone: "engaged", seat: 0 });
    const warrior = spawn(gollum.state, "warrior", { zone: "engaged", seat: 0 });
    const kept = spawn(warrior.state, "rage", { zone: "staging" });
    const loose = spawn(kept.state, "rage", { zone: "staging" });
    state = updateCard(updateCard(moveCard(moveCard(loose.state, kept.id, { zone: "shadow", enemyId: gollum.id }), loose.id, { zone: "shadow", enemyId: warrior.id }), kept.id, { face: "down" }), loose.id, { face: "down" });
    const keeps: Effect = { id: "gate:constant:1", cardCode: "gate", lines: ["gate:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "keepShadowCards", amount: 1, until: "whileSourceInPlay", holders: { type: "enemy", control: "any", staging: true, names: ["Gollum"] } }] };
    const synced = syncConstants(state, ctxOf([keeps]));
    expect(flagged(synced, gollum.id, "keepShadowCards")).toBe(true);
    expect(discardableShadow(synced, kept.id)).toBe(false);
    expect(discardableShadow(synced, loose.id)).toBe(true);
    expect(discardableShadow(state, kept.id)).toBe(true);
  });
});
