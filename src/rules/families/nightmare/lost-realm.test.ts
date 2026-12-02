// Rules: rr.search, rr.reveal, rr.setup, rr.cancel, rr.refresh-phase, rr.damage, rr.defending-player, faq.victory-display, faq.cancel-encounter-card, faq.cancel-encounter-effect (data/rules/entries.json); ledger lines 903702:A:1, 903919:A:3, 903811:A:2,
// 903815:A:2, 903924:A:1, 903925:A:2, 903920:A:2, 903927:A:2, 903923:A:1. The engine pieces the Intruders in Chetwood, The Weather Hills and Deadmen's Dike Nightmare decks added: a search of the victory display that reveals, a search by title into
// the encounter discard pile, the Orc deck setup move, the Uncancelable marker, a ready that costs deck cards, the excess damage that discards, the deck cards placed under the source and the pick filter that leaves the source out.
import { describe, expect, it } from "vitest";

import type { Effect, Instruction } from "../../../catalog/boundary.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { readyAfterDiscard } from "./ready-discard.ts";
import { traitUncancelable } from "./uncancelable.ts";
import { shuffleEachIntoPile } from "./orc-deck.ts";
import { attachTo, spawn } from "../../core/zones.ts";
import { withSeat } from "../../core/state.ts";
import { codesIn, first, resolveRecords, where } from "../../../../test/harness/scene-kit.ts";
import { tableFromLayout } from "../../../../test/harness/layout.ts";
import { enemy, hero, send, table, treachery, until } from "../defense/table.ts";

const NIGHTMARE_CARDS = ["903702", "903709", "903710", "903811", "903812", "903813", "903815", "903919", "903920", "903921", "903923", "903924", "903925", "903927"];

describe("a search of the victory display that reveals (903702:A:1)", () => {
  it("reveals Rescue Iârion from the victory display into the staging area, and Iârion's Response does not hear it", () => {
    const made = tableFromLayout("intruders-in-chetwood", { staging: ["903702"], victory: ["09024"], deck: ["f0"] }, { extra: NIGHTMARE_CARDS });
    const source = first(made.state, "903702");
    const done = resolveRecords(syncConstants(made.state, made.ctx), made.ctx, "903702", "forced", source);
    expect(where(done.state, "09024")).toBe("staging");
    // Time 4 resolved as the side quest was revealed: the card is a staged side quest.
    expect(codesIn(done.state, "victory")).not.toContain("09024");
  });

  it("does nothing with no copy to find, or one already in play", () => {
    const made = tableFromLayout("intruders-in-chetwood", { staging: ["903702", "09024"], deck: ["f0"] }, { extra: NIGHTMARE_CARDS });
    const done = resolveRecords(syncConstants(made.state, made.ctx), made.ctx, "903702", "forced", first(made.state, "903702"));
    expect(codesIn(done.state, "staging").filter((code) => code === "09024")).toHaveLength(1);
  });
});

describe("a search by title into the encounter discard pile (903919:A:3)", () => {
  it("puts a copy of Cursed Dead of either printing from the encounter deck into the discard pile, for each player", () => {
    const made = tableFromLayout("deadmens-dike", { seats: 2, deck: ["09061", "903921", "f0"] }, { extra: NIGHTMARE_CARDS });
    const source = spawn(made.state, "903919", { zone: "nightmare" });
    const done = resolveRecords(source.state, made.ctx, "903919", "setup", source.id);
    const discarded = codesIn(done.state, "encounterDiscard").filter((code) => code === "09061" || code === "903921");
    expect(discarded).toHaveLength(2);
    expect(codesIn(done.state, "encounterDeck")).toContain("f0");
  });
});

describe("the Orc deck setup move (903811:A:2)", () => {
  it("moves each Captive Villager and Rearguard Ambusher from the encounter deck into the Orc deck", () => {
    const made = tableFromLayout("the-weather-hills", { deck: ["903812", "903813", "903813", "f0"], piles: { angmarOrcDeck: ["09043"] } }, { extra: NIGHTMARE_CARDS });
    const instruction: Extract<Instruction, { verb: "ShuffleEachIntoPile" }> = { verb: "ShuffleEachIntoPile", pile: "angmarOrcs", codes: ["903812", "903813"] };
    const moved = shuffleEachIntoPile(made.state, instruction);
    expect((moved.piles?.angmarOrcDeck ?? []).map((id) => moved.cards[id]?.code).sort()).toEqual(["09043", "903812", "903813", "903813"]);
    expect(codesIn(moved, "encounterDeck")).toEqual(["f0"]);
  });

  it("leaves them in the encounter deck when the scenario dealt no Orc deck", () => {
    const made = tableFromLayout("intruders-in-chetwood", { deck: ["903812", "f0"] }, { extra: NIGHTMARE_CARDS });
    const moved = shuffleEachIntoPile(made.state, { verb: "ShuffleEachIntoPile", pile: "angmarOrcs", codes: ["903812"] });
    expect(codesIn(moved, "encounterDeck")).toContain("903812");
  });
});

describe("the Uncancelable marker (903815:A:2, 903924:A:1)", () => {
  const cancel: Effect = { id: "t:response:1", cardCode: "t", lines: ["t:A:1"], timing: "response", instructions: [{ verb: "CancelEffect" }] };
  const reveal = (code: string) => ({ trigger: "whenRevealedPending", seat: 0, subject: code }) as const;

  it("bars the cancel of a Weather card's When Revealed effect, the card and its Shadow while Weather-torn Valley is active, and no other card", () => {
    const made = tableFromLayout("the-weather-hills", { active: "903815", staging: ["09054"] }, { extra: NIGHTMARE_CARDS });
    const state = syncConstants(made.state, made.ctx);
    const spawned = spawn(state, "09053", { zone: "staging" });
    expect(traitUncancelable(spawned.state, { trigger: "whenRevealedPending", seat: 0, subject: spawned.id }, cancel, made.ctx)).toBe(true);
    expect(traitUncancelable(spawned.state, { trigger: "encounterRevealed", seat: 0, subject: spawned.id }, cancel, made.ctx)).toBe(true);
    const other = spawn(state, "09025", { zone: "staging" });
    expect(traitUncancelable(other.state, reveal(other.id), cancel, made.ctx)).toBe(false);
    const notActive = tableFromLayout("the-weather-hills", { staging: ["903815"] }, { extra: NIGHTMARE_CARDS });
    const weatherCard = spawn(syncConstants(notActive.state, notActive.ctx), "09053", { zone: "staging" });
    expect(traitUncancelable(weatherCard.state, reveal(weatherCard.id), cancel, notActive.ctx)).toBe(false);
  });

  it("bars only the When Revealed effect under Decrepit City, never the card or a Shadow effect", () => {
    const made = tableFromLayout("deadmens-dike", { active: "903924" }, { extra: NIGHTMARE_CARDS });
    const state = syncConstants(made.state, made.ctx);
    const card = spawn(state, "09062", { zone: "staging" });
    expect(traitUncancelable(card.state, reveal(card.id), cancel, made.ctx)).toBe(true);
    expect(traitUncancelable(card.state, { trigger: "encounterRevealed", seat: 0, subject: card.id }, cancel, made.ctx)).toBe(false);
  });
});

describe("a hero that readies only when its controller discards (903925:A:2)", () => {
  it("discards the top card of its controller's deck to ready, and stays exhausted with an empty deck", () => {
    const made = tableFromLayout("deadmens-dike", { deckOf: ["f0", "f1"], exhaustedCards: ["dh1"] }, { extra: NIGHTMARE_CARDS });
    const hero = first(made.state, "dh1");
    const fear = spawn(made.state, "903925", { zone: "attached" });
    const attached = syncConstants(attachTo(fear.state, fear.id, hero), made.ctx);
    const paid = readyAfterDiscard(attached, hero);
    expect(paid).not.toBeNull();
    expect(paid?.seats[0]?.deck).toHaveLength(1);
    expect(paid?.seats[0]?.discard).toHaveLength(1);
    const none = withSeat(attached, 0, { ...attached.seats[0]!, deck: [] });
    expect(readyAfterDiscard(none, hero)).toBeNull();
  });
});

describe("the pick filter notSource (903923:A:1)", () => {
  it("leaves the card itself out of its own pick", () => {
    const made = tableFromLayout("deadmens-dike", { staging: ["903923", "903923", "09038"] }, { extra: NIGHTMARE_CARDS });
    const street = first(made.state, "903923");
    const pick = { type: "location", control: "any", staging: true, trait: "Fornost", notSource: true } as const;
    const found = pickCandidates(made.state, pick, 0, [], street, made.ctx);
    expect(found).not.toContain(street);
    expect(found).toHaveLength(2);
  });
});

describe("excess damage that discards from the deck (903920:A:2)", () => {
  const horde: Effect = { id: "horde:constant:1", cardCode: "horde", lines: ["horde:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "excessDiscards", amount: 1, until: "whileSourceInPlay", target: "self" }] };

  function attacked(attack: number, deckSize: number) {
    const built = table({ cards: [hero("a"), hero("b"), enemy("horde", { attack }), treachery("shade")], effects: [horde], heroes: [{ code: "a" }, { code: "b" }], enemies: [{ code: "horde" }], encounter: ["shade"] });
    let state = built.state;
    for (let index = 0; index < deckSize; index += 1) state = spawn(state, `p${index}`, { zone: "deck", seat: 0 }).state;
    const { ids, ctx } = built;
    const defense = until(send(state, { type: "DeclineEngage" }, ctx), ctx, (current) => current.window?.kind === "defense");
    return { ids, ctx, after: until(send(defense, { type: "Undefended", heroId: ids.a! }, ctx), ctx, (current) => current.pendingAttack == null && current.stack.length === 0) };
  }

  it("discards 1 card for each point of damage beyond the hero's remaining hit points, once the attack ends", () => {
    // 8 damage on a hero with 5 hit points: 3 points of excess.
    const { after } = attacked(8, 5);
    expect(after.seats[0]?.deck).toHaveLength(2);
    expect((after.seats[0]?.discard ?? []).filter((id) => after.cards[id]?.code.startsWith("p"))).toHaveLength(3);
  });

  it("discards what is left of a short deck and nothing when no damage goes beyond the hit points", () => {
    expect(attacked(8, 2).after.seats[0]?.deck).toHaveLength(0);
    expect(attacked(4, 5).after.seats[0]?.deck).toHaveLength(5);
  });
});

describe("deck cards placed under the source (903927:A:2)", () => {
  it("places the top 8 cards of each player's deck facedown under the side quest, all with fewer, still its owner's", () => {
    const made = tableFromLayout("deadmens-dike", { seats: 2, deckOf: [...["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"].map((code) => ({ code: `f${code}`, seat: 0 })), { code: "f0", seat: 1 }, { code: "f1", seat: 1 }] }, { extra: NIGHTMARE_CARDS });
    const done = resolveRecords(made.state, made.ctx, "903927", "whenRevealed");
    const under = Object.values(done.state.cards).filter((card) => card.zone === "under" && card.host === done.id);
    expect(under).toHaveLength(10);
    expect(under.filter((card) => card.owner === 1 || card.controller === 1)).toHaveLength(2);
    expect(done.state.seats[0]?.deck).toHaveLength(2);
    expect(done.state.seats[1]?.deck).toHaveLength(0);
  });
});
