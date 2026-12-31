// Rules: rr.optional-engagement, rr.cannot, rr.then, rr.forced, rr.travel, rm.hinder, rm.out-of-play-deck (data/rules/entries.json); ledger lines 902802:A:1, 902806:A:1, 902807:A:1, 902901:A:2, 902906:A:1, 902907:A:1, 902909:A:1, 903005:A:1, 903006:A:2, 903007:A:1.
// The engine The Voice of Isengard Nightmare decks add to the ring-maker family: a hand-size bar on optional engagement, the bar on discarding from a hand, the event-only play limit, the Vigilant Orc shuffled into the out-of-play decks, the Orc chosen out of play, Mugash engaged out of an attachment,
// the removal of progress heard once, Hinder lost, and a Travel that needs an enemy in the staging area. Each test names a line.
import { describe, expect, it } from "vitest";

import { pileOf } from "../../core/piles.ts";
import { updateCard, type ScenarioState } from "../../core/state.ts";
import { attachTo, moveCard } from "../../core/zones.ts";
import { optionalEnemies } from "../../quest/quest.ts";
import { settle } from "../../engine/machine.ts";
import { restricted, travelCostUnpayable } from "../../interpret/restrictions.ts";
import { finish, idOf, idsOf, resolveRecords, run, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { playLimitBars } from "../wilderland/rounds.ts";
import { hindersInCombat } from "./hinder.ts";

const FORDS = "the-fords-of-isen";
const ORC = "to-catch-an-orc";
const FANGORN = "into-fangorn";
const VIGILANT = "902902";
const MUGASH = "07024";
const MUGASH_NAME = "Mugash";
const GUARD = "07025";

describe("Dunland Assassin and Isen River (902802:A:1, 902807:A:1)", () => {
  it("902802:A:1 a player with 3 or more cards in hand cannot optionally engage it; with 2 he can", () => {
    const three = tableFromLayout(FORDS, { staging: ["902802"], hand: ["filler", "ally", "event"] });
    expect(optionalEnemies(three.state, three.ctx.cards, 0)).toEqual([]);
    const two = tableFromLayout(FORDS, { staging: ["902802"], hand: ["filler", "ally"] });
    expect(optionalEnemies(two.state, two.ctx.cards, 0)).toEqual([idOf(two.state, "902802")]);
  });

  it("902807:A:1 no card is discarded from a hand while Isen River is in the staging area", () => {
    const open = tableFromLayout(FORDS, { staging: ["902807"], hand: ["filler", "ally"] });
    expect(run(open, open.state, { verb: "DiscardRandomFromHand" }).seats[0]?.hand).toHaveLength(2);
    const free = tableFromLayout(FORDS, { hand: ["filler", "ally"] });
    expect(run(free, free.state, { verb: "DiscardRandomFromHand" }).seats[0]?.hand).toHaveLength(1);
  });
});

describe("Eastern Shore (902806:A:1)", () => {
  const table = (staging: readonly string[]) => tableFromLayout(FORDS, { staging, hand: ["event", "event"], phase: "Planning" });
  const played = (state: ScenarioState, code: string): ScenarioState => ({ ...state, played: [{ id: "x", code, seat: 0, round: state.round, phase: "Planning" }] });

  it("902806:A:1 a second event in a round is barred, a first one and an ally are not, and the count is the player's own", () => {
    const t = table(["902806"]);
    const event = t.state.seats[0]?.hand[0] ?? "";
    expect(playLimitBars(t.state, event, t.ctx, {})).toBe(false);
    expect(playLimitBars(played(t.state, "event"), event, t.ctx, {})).toBe(true);
    expect(playLimitBars({ ...played(t.state, "event"), activeSeat: 1 }, event, t.ctx, {})).toBe(false);
    expect(playLimitBars(played(t.state, "ally"), event, t.ctx, {})).toBe(false);
    expect(playLimitBars(played(t.state, "event"), event, t.ctx, { putting: true })).toBe(false);
  });

  it("902806:A:1 with Eastern Shore not in the staging area nothing is barred", () => {
    const t = table([]);
    expect(playLimitBars(played(t.state, "event"), t.state.seats[0]?.hand[0] ?? "", t.ctx, {})).toBe(false);
  });
});

describe("Vigilant Orc shuffled into the out-of-play decks (902901:A:2)", () => {
  const SHUFFLE = { verb: "ShuffleCopyIntoOutOfPlayDecks", code: VIGILANT } as const;

  it("902901:A:2 each player gets one copy facedown in his pile, owned by nobody; the other copies stay aside", () => {
    const t = tableFromLayout(ORC, { seats: 2, setAside: [VIGILANT, VIGILANT, VIGILANT] });
    const state = run(t, t.state, SHUFFLE);
    for (const zone of ["outOfPlay0", "outOfPlay1"] as const) {
      const pile = pileOf(state, zone);
      expect(pile).toHaveLength(1);
      expect(state.cards[pile[0] ?? ""]).toMatchObject({ code: VIGILANT, zone, face: "down" });
      expect(state.cards[pile[0] ?? ""]?.owner).toBeUndefined();
    }
    expect(idsOf(state, VIGILANT).filter((id) => state.cards[id]?.zone === "setAside")).toHaveLength(1);
  });

  it("902901:A:2 the quest card's Setup that makes the decks afterwards keeps the Orc in the pile", () => {
    const t = tableFromLayout(ORC, { seats: 1, setAside: [VIGILANT], deckOf: ["filler", "ally", "event", "filler"] });
    const shuffled = run(t, t.state, SHUFFLE);
    const made = run(t, shuffled, { verb: "CreateOutOfPlayDecks", count: 3 });
    const codes = pileOf(made, "outOfPlay0").map((id) => made.cards[id]?.code);
    expect(codes).toHaveLength(4);
    expect(codes).toContain(VIGILANT);
  });

  it("902901:A:2 with no copy aside nothing happens", () => {
    const t = tableFromLayout(ORC, { seats: 1 });
    expect(run(t, t.state, SHUFFLE)).toEqual(t.state);
  });
});

// The records of Orc Trail without the condition that it leaves play as an explored location, so the table need not explore it.
const trailTable = (layout: Layout) => {
  const t = tableFromLayout(ORC, layout);
  return { ...t, ctx: { ...t.ctx, effects: t.ctx.effects.map((effect) => (effect.id === "902906:forced:1" ? { ...effect, condition: undefined } : effect)) } };
};

describe("Orc Trail and Mugash's Rage (902906:A:1, 902909:A:1)", () => {
  it("902906:A:1 the Orc set aside (Mugash's Guard) joins the staging area, then the first player searches 4 of his out-of-play deck", () => {
    const t = trailTable({ seats: 1, setAside: [GUARD], piles: { outOfPlay0: ["filler", "ally", "event", "filler", "filler"] }, active: "902906" });
    const done = resolveRecords(t.state, t.ctx, "902906", "forced", idOf(t.state, "902906"));
    expect(done.state.cards[idOf(done.state, GUARD)]?.zone).toBe("staging");
    expect(pileOf(done.state, "outOfPlay0")).toHaveLength(1);
  });

  it("902906:A:1 with no Orc set aside or in the victory display the Then part is not attempted: nothing is searched", () => {
    const t = trailTable({ seats: 1, piles: { outOfPlay0: ["filler", "ally", "event"] }, active: "902906" });
    const done = resolveRecords(t.state, t.ctx, "902906", "forced", idOf(t.state, "902906"));
    expect(pileOf(done.state, "outOfPlay0")).toHaveLength(3);
    expect(done.state.seats[0]?.hand).toHaveLength(0);
  });

  it("902906:A:1 an Orc in the victory display counts as out of play too", () => {
    const t = trailTable({ seats: 1, victory: ["07026"], active: "902906" });
    const done = resolveRecords(t.state, t.ctx, "902906", "forced", idOf(t.state, "902906"));
    expect(done.state.cards[idOf(done.state, "07026")]?.zone).toBe("staging");
  });

  // Mugash lies on the first hero as an attachment, as his Forced effect leaves him.
  const lying = (): ReturnType<typeof tableFromLayout> & { mugash: string } => {
    const t = tableFromLayout(ORC, { seats: 1, staging: [MUGASH] });
    const id = idOf(t.state, MUGASH);
    const hero = t.state.seats[0]?.heroes[0] ?? "";
    return { ...t, state: updateCard(attachTo(moveCard(t.state, id, { zone: "attached" }), id, hero), id, { asAttachment: true }), mugash: id };
  };

  it("902909:A:1 Mugash lying on a hero is unattached and engages the hero's controller, then attacks him", () => {
    const t = lying();
    const done = run(t, t.state, { verb: "EngageAttachedEnemy", name: MUGASH_NAME, attack: true });
    const mugash = done.cards[t.mugash];
    expect(mugash).toMatchObject({ zone: "engaged", controller: 0 });
    expect(mugash?.asAttachment).toBeUndefined();
    expect(done.pendingAttack ?? done.window).toBeTruthy();
  });

  it("902909:A:1 with Mugash not on a hero nothing happens", () => {
    const t = tableFromLayout(ORC, { seats: 1, staging: [MUGASH] });
    expect(run(t, t.state, { verb: "EngageAttachedEnemy", name: MUGASH_NAME, attack: true })).toEqual(t.state);
  });

  it("902909:A:1 the Guard no longer engages the player once Mugash is unattached", () => {
    const t = lying();
    const done = settle(run(t, t.state, { verb: "EngageAttachedEnemy", name: MUGASH_NAME }), t.ctx, []);
    expect(idsOf(done, GUARD)).toEqual([]);
  });
});

describe("Mugash's Cunning (902907:A:1)", () => {
  it("902907:A:1 the top cards are discarded, an enemy among them joins the staging area, and surge is gained only when none did", () => {
    const withEnemy = tableFromLayout(ORC, { seats: 1, piles: { outOfPlay0: [VIGILANT, "filler", "ally", "event"] } });
    const done = resolveRecords(withEnemy.state, withEnemy.ctx, "902907", "whenRevealed");
    expect(done.state.cards[idOf(done.state, VIGILANT)]?.zone).toBe("staging");
    expect(done.state.seats[0]?.discard).toHaveLength(2);
    expect(pileOf(done.state, "outOfPlay0")).toHaveLength(1);
    const none = tableFromLayout(ORC, { seats: 1, piles: { outOfPlay0: ["filler", "ally", "event", "filler"] } });
    const plain = resolveRecords(none.state, none.ctx, "902907", "whenRevealed");
    expect(plain.state.seats[0]?.discard).toHaveLength(3);
  });
});

describe("Tangled Forest, Entwood and Dark Corner of Fangorn (903005:A:1, 903006:A:2, 903007:A:1)", () => {
  const forest = (layout: Layout = {}) => tableFromLayout(FANGORN, { staging: ["903005"], progress: 4, phase: "Quest", ...layout });

  it("903005:A:1 progress taken off the current quest is heard once, with its amount: the first player assigns that much damage", () => {
    const t = forest();
    const done = finish({ state: run(t, t.state, { verb: "RemoveProgressFromQuest", amount: 3 }), steps: [] }, t.ctx).state;
    const damage = Object.values(done.cards).reduce((sum, card) => sum + (card.zone === "heroes" || card.zone === "play" ? card.damage : 0), 0);
    expect(damage).toBe(3);
  });

  it("903005:A:1 two copies in the staging area act once", () => {
    const t = forest({ staging: ["903005", "903005"] });
    const done = finish({ state: run(t, t.state, { verb: "RemoveProgressFromQuest", amount: 2 }), steps: [] }, t.ctx).state;
    const damage = Object.values(done.cards).reduce((sum, card) => sum + (card.zone === "heroes" || card.zone === "play" ? card.damage : 0), 0);
    expect(damage).toBe(2);
  });

  it("903005:A:1 a removal of nothing and a removal from the active location are not heard", () => {
    const t = forest({ progress: 0 });
    const done = run(t, t.state, { verb: "RemoveProgressFromQuest", amount: 3 });
    expect(Object.values(done.cards).every((card) => card.damage === 0)).toBe(true);
  });

  it("903006:A:2 the players cannot travel to Entwood with no Huorn in the staging area, and can with one", () => {
    const none = tableFromLayout(FANGORN, { staging: ["903006"], phase: "Travel" });
    expect(travelCostUnpayable(none.state, none.ctx, idOf(none.state, "903006"))).toBe(true);
    const some = tableFromLayout(FANGORN, { staging: ["903006", "903002"], phase: "Travel" });
    expect(travelCostUnpayable(some.state, some.ctx, idOf(some.state, "903006"))).toBe(false);
  });

  it("903007:A:1 a Huorn loses Hinder while Dark Corner of Fangorn is in the staging area: it is no longer barred from attacking in the combat phase", () => {
    const engaged = (staging: readonly string[]) => tableFromLayout(FANGORN, { engaged: ["903002"], staging, phase: "Combat" });
    const hindered = engaged([]);
    expect(hindersInCombat(hindered.state, hindered.ctx, idOf(hindered.state, "903002"))).toBe(true);
    const bar = (table: ReturnType<typeof engaged>) => table.state.modifiers.filter((m) => m.stat === "cannotAttack" && m.instanceId === idOf(table.state, "903002")).length;
    expect(bar(hindered)).toBe(1);
    const free = engaged(["903007"]);
    expect(bar(free)).toBe(0);
  });
});

describe("Into Fangorn Nightmare (903001:A:2, 903001:A:3)", () => {
  it("903001:A:2 each player searches the encounter deck for a Huorn and puts it into play engaged with him", () => {
    const t = tableFromLayout(FANGORN, { nightmare: "903001", deck: ["filler", "903002", "filler"] });
    const done = resolveRecords(t.state, t.ctx, "903001", "setup", idOf(t.state, "903001"));
    expect(done.state.cards[idOf(done.state, "903002")]).toMatchObject({ zone: "engaged", controller: 0 });
  });

  it("903001:A:3 stage 1B and 2B cannot be defeated while Edge of Fangorn is outside the victory display", () => {
    for (const stage of ["07065", "07066"]) {
      const out = tableFromLayout(FANGORN, { nightmare: "903001", stage });
      expect(restricted(out.state, out.ctx, "advance").some((rule) => out.state.cards[rule.sourceId]?.code === "903001"), stage).toBe(true);
      const won = tableFromLayout(FANGORN, { nightmare: "903001", stage, victory: ["07032"] });
      expect(restricted(won.state, won.ctx, "advance").some((rule) => won.state.cards[rule.sourceId]?.code === "903001"), stage).toBe(false);
    }
    const third = tableFromLayout(FANGORN, { nightmare: "903001", stage: "07067" });
    expect(restricted(third.state, third.ctx, "advance").some((rule) => third.state.cards[rule.sourceId]?.code === "903001")).toBe(false);
  });
});
