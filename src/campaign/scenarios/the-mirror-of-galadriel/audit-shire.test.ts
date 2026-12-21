// Rules: rr.shadow-effects, rr.travel, rr.forced, rr.cost, alep.the-mirror-of-galadriel-retreat, alep.the-mirror-of-galadriel-active-location (data/rules/entries.json); ledger lines of The Mirror of Galadriel (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md)
import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { run as runInstruction, answering, drive, fightEnemy, finish, idOf, legalIntents, legalTargets, opened, resolveRecords, revealFromTop, send, statOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { flagged, updateCard, type ScenarioState } from "../../../rules/core/state.ts";

// An audit of The Mirror of Galadriel written from the printed lines (Shire, Set 2 and the stages): each test plays the moment the card prints and again without the records of its line, where it must fail.
// The stand-ins are dh1 and dh2 (Defense 2) of the first seat and dh3 of the second; f3 is an enemy of Attack 1, so dh1 takes no damage from its attack. 505048 (quest points 4) is the active location; the stage 505005 is the quest.
const ID = "the-mirror-of-galadriel";
const STAGE = "505005";
const ACTIVE = "505048";
const table = (effects: readonly Effect[]) => (layout: Layout) => tableFromLayout(ID, layout, { effects });
const cardOf = (state: ScenarioState, code: string) => state.cards[idOf(state, code)]!;
const progressOn = (state: ScenarioState, code: string): number => cardOf(state, code).progress ?? 0;
const damageOn = (state: ScenarioState, code: string): number => Object.values(state.cards).find((card) => card.code === code)?.damage ?? 0;

describe("The Farthings' and the Shire locations' Shadow effects", () => {
  // The shadow card is dealt to f3, which attacks dh1; `pick` names the options the defending player takes.
  const shadowed = (effects: readonly Effect[], shadow: string, layout: Layout, ...picks: string[]) => fightEnemy(table(effects), shadow, "f3", { mirror: {}, ...layout }, { pick: answering(...picks).pick });
  const farthing = (line: string, code: string): void => {
    lineSpec(line, "with an active location the defending player deals 1 damage to the defending character or retreats 2, and without one does both", (effects) => {
      const damaged = shadowed(effects, code, { active: ACTIVE }, "damage").run.state;
      expect([damageOn(damaged, "dh1"), progressOn(damaged, ACTIVE), progressOn(damaged, STAGE)]).toEqual([1, 0, 0]);
      const retreated = shadowed(effects, code, { active: ACTIVE }, "retreat").run.state;
      expect([damageOn(retreated, "dh1"), progressOn(retreated, ACTIVE), progressOn(retreated, STAGE)]).toEqual([0, 2, 0]);
      const both = shadowed(effects, code, {}).run.state;
      expect([damageOn(both, "dh1"), progressOn(both, STAGE)]).toEqual([1, 2]);
    });
  };
  farthing("506077:A:2", "506077");
  farthing("506078:A:2", "506078");
  farthing("506079:A:2", "506079");
  farthing("506080:A:2", "506080");

  lineSpec("506076:A:2", "retreat 2 with an active location (2 progress on it), retreat 4 instead without one (4 on the quest)", (effects) => {
    const withLocation = shadowed(effects, "506076", { active: ACTIVE }).run.state;
    expect([progressOn(withLocation, ACTIVE), progressOn(withLocation, STAGE)]).toEqual([2, 0]);
    const without = shadowed(effects, "506076", {}).run.state;
    expect(progressOn(without, STAGE)).toBe(4);
  });


  // FAULT: the card prints "retreat 2 (retreat 4 instead if you do not have an active location)", so an active location that the retreat 2 explores still means retreat 2 only; the engine reads the active location again after the first Retreat and also retreats 4.
  it.fails("506076:A:2 an active location that retreat 2 explores (quest points 2) takes the 2 and nothing goes on the quest", () => {
    const done = shadowed(EFFECTS, "506076", { active: "505047" }).run.state;
    expect([progressOn(done, "505047"), progressOn(done, STAGE)]).toEqual([2, 0]);
  });

  // FAULT: the card prints "either deal 1 damage or retreat 2 (if you do not have an active location, do both instead)"; the player had an active location, so one option is taken, but the engine reads the active location again after the retreat explored it and also deals the damage and retreats 2 more.
  for (const [line, code] of [["506077:A:2", "506077"], ["506078:A:2", "506078"], ["506079:A:2", "506079"], ["506080:A:2", "506080"]] as const) {
    it.fails(`${line} retreating 2 onto an active location that it explores (quest points 2) does not also deal the damage`, () => {
      const done = shadowed(EFFECTS, code, { active: "505047" }, "retreat").run.state;
      expect([damageOn(done, "dh1"), progressOn(done, "505047"), progressOn(done, STAGE)]).toEqual([0, 2, 0]);
    });
  }

  lineSpec("506075:A:2", "the Ring-lord player exhausts The One Ring, or the attacking enemy gets +3 Attack; an exhausted Ring leaves only the Attack", (effects) => {
    const ring: Layout = { attached: [{ code: "505044", to: "dh1" }] };
    const exhausted = shadowed(effects, "506075", ring, "exhaust").run.state;
    expect([cardOf(exhausted, "505044").exhausted, damageOn(exhausted, "dh1")]).toEqual([true, 0]);
    // The attack 1 and 3 is 4 against Defense 2: 2 damage.
    const boosted = shadowed(effects, "506075", ring, "attack").run.state;
    expect([cardOf(boosted, "505044").exhausted, damageOn(boosted, "dh1")]).toEqual([false, 2]);
    const spent = shadowed(effects, "506075", { ...ring, exhaustedCards: ["505044"] }, "exhaust").run.state;
    expect(damageOn(spent, "dh1")).toBe(2);
  });

  lineSpec("506075:A:2", "with two players the Ring-lord player answers, not the defending player", (effects) => {
    // The Ring lies on the hero dh3 of the second seat; the first seat defends.
    const asked: number[] = [];
    fightEnemy(table(effects), "506075", "f3", { mirror: {}, seats: 2, attached: [{ code: "505044", to: "dh3" }] }, { pick: (state) => { if (state.window?.kind === "choose") asked.push(state.window.seat); return "attack"; } });
    expect(asked).toEqual([1]);
  });

  lineSpec("506073:A:2", "places 1 Threat token on The Ring Stays in the Shire, and 3 when the defending player has no active location", (effects) => {
    const threatOf = (layout: Layout): number => {
      const done = shadowed(effects, "506073", { staging: ["506069"], ...layout }).run.state;
      return statOf(done, table(effects)({ staging: ["506069"] }).ctx.cards, "506069", "threat");
    };
    const base = threatOf({ active: ACTIVE }) - 1;
    expect(threatOf({})).toBe(base + 3);
  });
});


// The players travel to `code` (the Siege of Middle-earth lies in the staging area, so each player has an active location of their own) and answer the choices that follow with `picks`, in order (the first option when none is left).
const SIEGE = "505019";
type Extra = { extra?: readonly string[]; round?: number };
const travelTable = (effects: readonly Effect[], layout: Layout, code: string, options: Extra = {}) => tableFromLayout(ID, { phase: "Travel", mirror: {}, ...layout, staging: [SIEGE, code, "place", ...(layout.staging ?? [])] }, { effects, ...options });
const travelled = (effects: readonly Effect[], layout: Layout, code: string, picks: readonly string[] = [], options: Extra = {}) => {
  const made = travelTable(effects, layout, code, options);
  const run = send(opened(made), { type: "Travel", locationId: idOf(made.state, code) }, made.ctx);
  return finish(run, made.ctx, answering(...picks).pick).state;
};
const canTravel = (effects: readonly Effect[], layout: Layout, code: string, options: Extra = {}): boolean => {
  const made = travelTable(effects, layout, code, options);
  return legalTargets(opened(made).state, { type: "Travel" }, made.ctx).includes(idOf(made.state, code));
};

describe("The Shire locations' Travel effects", () => {
  lineSpec("506075:A:1", "retreat 5 before the location is the active location, so all 5 go on the quest", (effects) => {
    expect(progressOn(travelled(effects, {}, "506075", ["done"]), STAGE)).toBe(5);
  });

  // FAULT: the card prints that each character exhausted for it reduces the retreat by its Defense (Defense 2 hero: retreat 3, two heroes: retreat 1); the engine reduces it by the Defense plus 1 (retreat 2, and 0 for two heroes).
  it.fails("506075:A:1 exhausting a hero of Defense 2 reduces the retreat 5 to 3, and two heroes to 1", () => {
    expect(progressOn(travelled(EFFECTS, {}, "506075", ["dh1", "done"]), STAGE)).toBe(3);
    expect(progressOn(travelled(EFFECTS, {}, "506075", ["dh1", "dh2", "done"]), STAGE)).toBe(1);
  });

  lineSpec("506076:A:1", "deals 1 shadow card to an enemy engaged with you, and the players cannot travel there with no enemy engaged with them", (effects) => {
    const done = travelled(effects, { engaged: ["f3"], deck: ["f0", "f0"] }, "506076");
    expect(cardOf(done, "f3").shadowId).not.toBeNull();
    expect(canTravel(effects, { engaged: [] }, "506076")).toBe(false);
    expect(canTravel(effects, { engaged: [{ code: "f3", seat: 1 }], seats: 2 }, "506076")).toBe(false);
  });

  lineSpec("506073:A:1", "returns an enemy engaged with you to the staging area, where it makes no engagement check but attacks you in the combat phase; with none engaged the players cannot travel there", (effects) => {
    // The Greenway Footpad (50724, engagement cost 25, Attack 4) would be engaged again by the check of the encounter phase at threat 28.
    const layout: Layout = { engaged: ["50724"], deck: ["f0", "f0"] };
    expect(cardOf(travelled(effects, layout, "506073"), "50724").zone).toBe("staging");
    const made = travelTable(effects, layout, "506073");
    const run = drive(made, send(opened(made), { type: "Travel", locationId: idOf(made.state, "506073") }, made.ctx), (state) => state.pendingAttack != null);
    const footpad = idOf(run.state, "50724");
    expect(run.steps.some((step) => step.kind === "attack" && step.enemyId === footpad)).toBe(true);
    expect(run.steps.some((step) => step.kind === "engage" && step.enemyId === footpad)).toBe(false);
    expect(canTravel(effects, { engaged: [] }, "506073")).toBe(false);
  });

  lineSpec("506077:A:1", "after it becomes your active location you exhaust a Ranger you control, or search for Wraiths from the North and reveal it", (effects) => {
    // Two players and a second location keep the travel phase open for the second player, so the exhausted Ranger is read before the refresh phase readies it.
    const withRanger = travelled(effects, { seats: 2, play: ["12144"], deck: ["f0"] }, "506077", ["exhaust"], { extra: ["12144"] });
    expect(cardOf(withRanger, "12144").exhausted).toBe(true);
    // No Ranger: the exhaust is not offered, so the search is taken without a question, and Wraiths from the North is revealed.
    const made = travelTable(effects, { seats: 2, deck: ["f0", "506083"] }, "506077");
    const run = finish(send(opened(made), { type: "Travel", locationId: idOf(made.state, "506077") }, made.ctx), made.ctx);
    expect(run.steps.some((step) => step.kind === "reveal" && step.cardId === idOf(made.state, "506083"))).toBe(true);
    // A table that has no Wraiths from the North reveals nothing.
    const none = travelTable(effects, { seats: 2, deck: ["f0"] }, "506077");
    expect(finish(send(opened(none), { type: "Travel", locationId: idOf(none.state, "506077") }, none.ctx), none.ctx).steps.some((step) => step.kind === "reveal")).toBe(false);
  });

  lineSpec("506078:A:1", "discards 2 random cards from your hand, then you may search your deck for Farmer Maggot or a Creature ally of cost 2 or less; with fewer than 2 cards the players cannot travel there", (effects) => {
    const layout: Layout = { hand: ["event", "event", "event"], deckOf: ["141008", "302047", "302041", "ally"] };
    const extra = { extra: ["141008", "302047", "302041"] };
    const searched = travelled(effects, layout, "506078", ["search", "141008"], extra);
    expect(Object.values(searched.cards).filter((card) => card.zone === "discard" && card.code === "event")).toHaveLength(2);
    expect(cardOf(searched, "141008").zone).toBe("play");
    const declined = travelled(effects, layout, "506078", ["decline"], extra);
    expect(cardOf(declined, "141008").zone).not.toBe("play");
    // A Creature ally of cost 2 is offered with Farmer Maggot (cost 3), the stand-in ally with no Creature trait is not.
    const asked = answering("search");
    const made = travelTable(effects, layout, "506078", extra);
    finish(send(opened(made), { type: "Travel", locationId: idOf(made.state, "506078") }, made.ctx), made.ctx, asked.pick);
    expect(asked.asked.at(-1)?.map((id) => made.state.cards[id]?.code).sort()).toEqual(["141008", "302041", "302047"]);
    expect(canTravel(effects, { hand: ["event"] }, "506078")).toBe(false);
  });

  // The travel to South Farthing is refused (see the FAULT below), so its effect is resolved by its records.
  const exhaustedAttachments = (state: ScenarioState): number => Object.values(state.cards).filter((card) => card.code === "attachment" && card.exhausted).length;
  const resolvedSouth = (effects: readonly Effect[], layout: Layout, picks: readonly string[]): ScenarioState => {
    const made = tableFromLayout(ID, { phase: "Travel", mirror: {}, staging: [SIEGE, "506079"], ...layout }, { effects, extra: ["06082", "22115"] });
    return resolveRecords(made.state, made.ctx, "506079", "travel", undefined, answering(...picks).pick).state;
  };

  lineSpec("506079:A:1", "exhausts all ready attachments you control, and with at least 3 you may search your deck for an Item attachment (a Pipe goes into play, any other to your hand)", (effects) => {
    const three: Layout = { seats: 2, attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh2" }], deckOf: ["06082", "22115", "ally"] };
    const item = resolvedSouth(effects, three, ["search", "06082"]);
    expect([exhaustedAttachments(item), cardOf(item, "06082").zone]).toEqual([3, "hand"]);
    expect(cardOf(resolvedSouth(effects, three, ["search", "22115"]), "22115").zone).toBe("play");
    expect(cardOf(resolvedSouth(effects, three, ["decline"]), "06082").zone).toBe("deck");
    // Two ready attachments are exhausted but no search is offered, and an exhausted attachment is not exhausted again (it was not ready).
    const two: Layout = { attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }], deckOf: ["06082"] };
    const done = resolvedSouth(effects, two, []);
    expect([exhaustedAttachments(done), cardOf(done, "06082").zone]).toEqual([2, "deck"]);
  });

  // FAULT: the card prints "exhaust all ready attachments you control; if you exhausted at least 3, you may search", so the players can travel there with 3 ready attachments (or with 2, exhausting both); the engine refuses every travel to it as an unpayable cost, because both options need X of 3 before the effect has counted anything.
  it.fails("506079:A:1 the players can travel to South Farthing with 3 ready attachments", () => {
    expect(canTravel(EFFECTS, { attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] }, "506079")).toBe(true);
  });

  lineSpec("506080:A:1", "raises your threat by 5, then you may search your deck for a unique Hobbit ally and put it into play", (effects) => {
    const layout: Layout = { seats: 2, deckOf: ["21003", "ally"] };
    const extra = { extra: ["21003"] };
    const searched = travelled(effects, layout, "506080", ["search"], extra);
    expect([searched.seats[0]?.threat, cardOf(searched, "21003").zone, searched.seats[1]?.threat]).toEqual([33, "play", 28]);
    const declined = travelled(effects, layout, "506080", ["decline"], extra);
    expect([declined.seats[0]?.threat, cardOf(declined, "21003").zone]).toEqual([33, "deck"]);
  });
});

describe("The Hill, Wolves from the East and Sneak Attack", () => {
  lineSpec("506074:A:1", "from round 5 the players must travel to The Hill if able: in rounds 5 and 6 no other location and no decline is offered, in rounds 4 and 7 they are", (effects) => {
    const offered = (round: number) => {
      const made = travelTable(effects, {}, "506074", { round });
      const state = opened(made).state;
      return [legalTargets(state, { type: "Travel" }, made.ctx).map((id) => state.cards[id]?.code).sort(), legalIntents(state, made.ctx).some((intent) => intent.type === "DeclineTravel")] as const;
    };
    for (const round of [5, 6]) expect(offered(round)).toEqual([["506074"], false]);
    for (const round of [4, 7]) expect(offered(round)).toEqual([["506074", "place"], true]);
  });

  lineSpec("506074:A:2", "shuffles the encounter discard pile into the deck, discards the top X cards (X the Threat tokens on The Ring Stays in the Shire) and each player reveals a different treachery discarded this way", (effects) => {
    // Two Threat tokens on the objective; the deck holds 2 treacheries and the discard pile 1, so the shuffle makes 3 and X discards 2.
    const layout: Layout = { seats: 2, deck: ["treachery", "treachery"], discard: ["treachery"], staging: ["506069"], modified: [{ code: "506069", from: "506069", stats: [["threat", 2]] }] };
    const made = travelTable(effects, layout, "506074");
    const run = finish(send(opened(made), { type: "Travel", locationId: idOf(made.state, "506074") }, made.ctx), made.ctx);
    expect(run.state.encounterDeck).toHaveLength(1);
    const revealed = run.steps.filter((step) => step.kind === "reveal").map((step) => (step.kind === "reveal" ? step.cardId : ""));
    expect(new Set(revealed).size).toBe(2);
    expect(revealed.map((id) => run.state.cards[id]?.code)).toEqual(["treachery", "treachery"]);
  });

  lineSpec("506090:A:2", "the player who revealed it deals 4 damage to a hero they control, discards 3 random cards from their hand and raises their threat by 5", (effects) => {
    const made = table(effects)({ hand: ["event", "event", "event", "event"], deck: ["f0"] });
    const done = finish({ state: revealFromTop(made.state, made.ctx, "506090", []).state, steps: [] }, made.ctx, answering("dh1").pick).state;
    expect([damageOn(done, "dh1") + damageOn(done, "dh2"), done.seats[0]?.hand.length, done.seats[0]?.threat]).toEqual([4, 1, 33]);
  });

  // The treachery is revealed from the top of the encounter deck by the first player, and `picks` answer its choices in order.
  const revealed = (effects: readonly Effect[], code: string, layout: Layout, ...picks: string[]): ScenarioState => {
    const made = table(effects)({ mirror: {}, ...layout });
    return finish({ state: revealFromTop(made.state, made.ctx, code, []).state, steps: [] }, made.ctx, answering(...picks).pick).state;
  };

  lineSpec("506084:A:1", "each player with a Northeast, East or Southeast active location resolves 3 times: a shadow card to an enemy with no shadow cards, or 1 damage to a hero", (effects) => {
    const heroDamage = (state: ScenarioState): number => damageOn(state, "dh1") + damageOn(state, "dh2") + damageOn(state, "dh3");
    // East Farthing is a Northeast, East and Southeast location. Three damage choices: 3 damage.
    expect(heroDamage(revealed(effects, "506084", { active: "506078", deck: ["f0"] }, "damage", "damage", "damage"))).toBe(3);
    // Two enemies with no shadow cards take 2 shadow cards, and the third choice is the damage.
    const shadows = revealed(effects, "506084", { active: "506078", engaged: ["f3", "f0"], deck: ["treachery", "treachery", "treachery"] }, "shadow", "f3", "shadow", "f0", "damage");
    expect([cardOf(shadows, "f3").shadowId != null, cardOf(shadows, "f0").shadowId != null, heroDamage(shadows)]).toEqual([true, true, 1]);
    // An active location with none of the three traits (Contested Courtyard), or no active location, leaves the player with nothing to resolve.
    expect(heroDamage(revealed(effects, "506084", { active: ACTIVE, deck: ["f0"] }, "damage", "damage", "damage"))).toBe(0);
    expect(heroDamage(revealed(effects, "506084", { deck: ["f0"] }, "damage", "damage", "damage"))).toBe(0);
    // With two players only the one with such an active location resolves it: the second player's hero takes the 3 damage.
    const second = revealed(effects, "506084", { seats: 2, mirror: { second: "506078" }, deck: ["f0"] }, "damage", "damage", "damage");
    expect([damageOn(second, "dh3"), damageOn(second, "dh1") + damageOn(second, "dh2")]).toEqual([3, 0]);
  });

  // FAULT: the card prints "deal a shadow card to an enemy with no shadow cards", and its record offers the enemies in the staging area too, but the shadow card is not dealt to an enemy of the staging area (the three choices leave the enemy with none).
  it.fails("506084:A:1 a shadow card is dealt to an enemy in the staging area that has none", () => {
    const done = revealed(EFFECTS, "506084", { active: "506078", staging: ["f3"], deck: ["treachery", "treachery", "treachery"] }, "shadow", "f3");
    expect(cardOf(done, "f3").shadowId).not.toBeNull();
  });

  // FAULT: the card prints "an enemy with no shadow cards", so once both enemies hold a shadow card the third resolution offers only the damage; the engine still offers the shadow option and both enemies (its pick of `hasShadow: false` filters nothing).
  it.fails("506084:A:1 an enemy that holds a shadow card is not offered for another one", () => {
    const made = table(EFFECTS)({ mirror: {}, active: "506078", engaged: ["f3", "f0"], deck: ["treachery", "treachery", "treachery"] });
    const asked = answering("shadow", "f3", "shadow", "f0", "damage");
    finish({ state: revealFromTop(made.state, made.ctx, "506084", []).state, steps: [] }, made.ctx, asked.pick);
    expect(asked.asked[4]).toEqual(["damage"]);
  });
});

describe("Easy Mode and Siege of Middle-earth", () => {
  // The quest phase of round `round`: the heroes commit and the staging step begins, where the Siege's Forced effect reveals the top card of the current wave deck for each player in turn order. `picks` answer the offers to engage.
  const stagingStep = (effects: readonly Effect[], layout: Layout, round: number, ...picks: string[]) => {
    const made = tableFromLayout(ID, { phase: "Quest", mirror: { current: "wave1" }, piles: { wave1Deck: ["f3", "f0"] }, ...layout, staging: [SIEGE, ...(layout.staging ?? [])] }, { effects, round });
    let run = send(send(opened(made), { type: "Commit", cardIds: [made.hero] }, made.ctx), { type: "Pass" }, made.ctx);
    if (made.seat1Hero != null) run = send(send(run, { type: "Commit", cardIds: [made.seat1Hero] }, made.ctx), { type: "Pass" }, made.ctx);
    return finish(run, made.ctx, answering(...picks).pick).state;
  };
  const inDeck = (state: ScenarioState, code: string): boolean => cardOf(state, code).zone === "wave1Deck";

  lineSpec("505019:A:2", "at the start of the staging step each player in turn order reveals the top card of the current wave deck and may engage it if it is an enemy", (effects) => {
    const one = stagingStep(effects, {}, 1, "engage");
    expect([cardOf(one, "f3").zone, inDeck(one, "f0")]).toEqual(["engaged", true]);
    expect(cardOf(stagingStep(effects, {}, 1, "stay"), "f3").zone).toBe("staging");
    // Round 2 is revealed too when the game is not Easy.
    expect(inDeck(stagingStep(effects, {}, 2, "stay"), "f3")).toBe(false);
    // Two players: the first reveals f3, the second f0, and each engages its own.
    const two = stagingStep(effects, { seats: 2 }, 1, "engage", "engage");
    expect([two.seats[0]?.engaged.map((id) => two.cards[id]?.code), two.seats[1]?.engaged.map((id) => two.cards[id]?.code)]).toEqual([["f3"], ["f0"]]);
    // A card that is not an enemy is revealed and gives no offer to engage.
    const treachery = stagingStep(effects, { piles: { wave1Deck: ["treachery", "f0"] } }, 1);
    expect(treachery.window?.kind).not.toBe("choose");
    expect(cardOf(treachery, "f0").zone).toBe("wave1Deck");
  });

  lineSpec("506068:A:2", "in easy mode the Forced effect of Siege of Middle-earth is ignored in even-numbered rounds, and not in odd ones", (effects) => {
    expect(inDeck(stagingStep(effects, { staging: ["506068"] }, 2), "f3")).toBe(true);
    expect(inDeck(stagingStep(effects, { staging: ["506068"] }, 4), "f3")).toBe(true);
    expect(inDeck(stagingStep(effects, { staging: ["506068"] }, 3, "stay"), "f3")).toBe(false);
    expect(inDeck(stagingStep(effects, { staging: ["506068"] }, 1, "stay"), "f3")).toBe(false);
    // Without Easy Mode in play round 2 reveals.
    expect(inDeck(stagingStep(effects, {}, 2, "stay"), "f3")).toBe(false);
  });

  lineSpec("506068:A:1", "Setup: Easy Mode attaches to Siege of Middle-earth, and attaches to nothing without it", (effects) => {
    const attached = (layout: Layout) => {
      const made = tableFromLayout(ID, { staging: [SIEGE], ...layout }, { effects });
      const done = resolveRecords(made.state, made.ctx, "506068", "setup");
      return done.state.cards[done.id]?.host;
    };
    const made = tableFromLayout(ID, { staging: [SIEGE] }, { effects });
    expect(attached({})).toBe(idOf(made.state, SIEGE));
    expect(attached({ staging: [] })).toBeNull();
  });
});

describe("The Ring Stays in the Shire", () => {
  // The Setup of 506069 resolves for the card that lies in the staging area; `picks` answer the choice of the starting hero.
  const setup = (effects: readonly Effect[], layout: Layout, extra: readonly string[], ...picks: string[]): ScenarioState => {
    const made = tableFromLayout(ID, { mirror: {}, staging: ["505044", "506069"], setAside: ["506073", "506074"], ...layout }, { effects, extra });
    return resolveRecords(made.state, made.ctx, "506069", "setup", idOf(made.state, "506069"), answering(...picks).pick).state;
  };
  const ringHost = (state: ScenarioState): string | undefined => state.cards[cardOf(state, "505044").host ?? ""]?.code;

  lineSpec("506069:A:1", "Setup: The One Ring attaches to a Hobbit hero if there is one, else to a hero chosen; the Shire set builds the encounter deck and the objective flips into the staging area", (effects) => {
    const hobbit = setup(effects, { heroes: ["02025"] }, ["02025"]);
    expect([ringHost(hobbit), cardOf(hobbit, "505044").face]).toEqual(["02025", "up"]);
    expect([cardOf(hobbit, "506073").zone, cardOf(hobbit, "506074").zone]).toEqual(["encounterDeck", "encounterDeck"]);
    expect([cardOf(hobbit, "506069").zone, cardOf(hobbit, "506069").face]).toEqual(["staging", "B"]);
    // With no Hobbit hero any hero is chosen: the first player's hero dh2 here.
    expect(ringHost(setup(effects, {}, [], "dh2"))).toBe("dh2");
  });

  // The quest phase: the first hero commits alone (Willpower 2), the staging area has no Threat, so the active location (Old Guesthouse, quest points 2) is explored by the 2 progress.
  const explored = (effects: readonly Effect[], ...picks: string[]): ScenarioState => {
    const made = tableFromLayout(ID, { phase: "Quest", mirror: {}, active: "505047", staging: [{ code: "506069", upgraded: true }], attached: [{ code: "505044", to: "dh1" }] }, { effects });
    const run = send(send(opened(made), { type: "Commit", cardIds: [made.hero] }, made.ctx), { type: "Pass" }, made.ctx);
    return finish(run, made.ctx, answering(...picks).pick).state;
  };

  lineSpec("506069:B:1", "after your active location is explored 2 Threat tokens go on the objective and you retreat 2, unless the Ring-lord player exhausts The One Ring to cancel the retreat", (effects) => {
    const retreated = explored(effects, "retreat");
    const made = tableFromLayout(ID, { staging: ["506069"] }, { effects });
    expect([cardOf(retreated, "505047").zone, progressOn(retreated, STAGE), statOf(retreated, made.ctx.cards, "506069", "threat")]).toEqual(["encounterDiscard", 2, 2]);
    expect(cardOf(retreated, "505044").exhausted).toBe(false);
    const cancelled = explored(effects, "cancel");
    expect([progressOn(cancelled, STAGE), cardOf(cancelled, "505044").exhausted, statOf(cancelled, made.ctx.cards, "506069", "threat")]).toEqual([0, true, 2]);
  });
});

describe("Barrow Wights and Bree Lowlifes", () => {
  const WIGHTS = { code: "506070", upgraded: true } as const;
  const codesIn = (state: ScenarioState, zone: string): string[] => Object.values(state.cards).filter((card) => card.zone === zone).map((card) => card.code).sort();
  const setupOf = (effects: readonly Effect[], code: string, layout: Layout): ScenarioState => {
    const made = tableFromLayout(ID, { mirror: {}, staging: [code], ...layout }, { effects });
    return resolveRecords(made.state, made.ctx, code, "setup", idOf(made.state, code)).state;
  };

  lineSpec("506070:A:1", "Setup builds the Wave 1 deck: 2 Barrow-wights, 3 Dark-wights and 3 Cold-wights", (effects) => {
    expect(codesIn(setupOf(effects, "506070", {}), "wave1Deck")).toEqual(["148011", "148011", "148012", "148012", "148012", "148013", "148013", "148013"]);
  });

  lineSpec("506070:B:1", "its hit points are 6 plus 2 Per Player", (effects) => {
    for (const seats of [1, 2] as const) {
      const made = tableFromLayout(ID, { seats, staging: [WIGHTS] }, { effects });
      expect(statOf(made.state, made.ctx.cards, "506070", "hitPoints")).toBe(6 + 2 * seats);
    }
  });

  lineSpec("506070:B:2", "after a Wight attacks and destroys no character the defending player retreats 2 or the enemy cannot take damage until the end of the round; a destroyed character or another enemy leaves it alone", (effects) => {
    const fought = (enemy: string, ...picks: string[]) => fightEnemy(table(effects), "treachery", enemy, { mirror: {}, staging: [WIGHTS] }, { pick: answering(...picks).pick });
    // Dark-wight (Attack 3, Defense 1) against Defense 2: 1 damage, no character is destroyed.
    expect(progressOn(fought("148013", "retreat").run.state, STAGE)).toBe(2);
    const protectedWight = fought("148013", "protect").run.state;
    expect([progressOn(protectedWight, STAGE), flagged(protectedWight, idOf(protectedWight, "148013"), "cannotTakeDamage")]).toEqual([0, true]);
    // The enemy of another trait does not trigger it.
    const other = fought("50724", "retreat").run.state;
    expect([progressOn(other, STAGE), other.window?.kind]).toEqual([0, expect.not.stringMatching("choose")]);
    // A hero destroyed by the attack (5 damage on 6 hit points, 1 more): no Forced effect.
    const destroyed = fightEnemy(table(effects), "treachery", "148013", { mirror: {}, staging: [WIGHTS] }, { pick: answering("retreat").pick, tweak: (state) => updateCard(state, idOf(state, "dh1"), { damage: 5 }) });
    expect(progressOn(destroyed.run.state, STAGE)).toBe(0);
  });

  lineSpec("506071:A:1", "Setup builds the Wave 2 deck (3 Lawless Ruffians, 2 Greenway Footpads, 3 Chetwood Outlaws) and sets the 5 Suspect enemies aside", (effects) => {
    const done = setupOf(effects, "506071", {});
    expect(codesIn(done, "wave2Deck")).toEqual(["50723", "50723", "50723", "50724", "50724", "50725", "50725", "50725"]);
    expect(codesIn(done, "setAside").filter((code) => /^507(09|1)/.test(code))).toEqual(["50709", "50710", "50711", "50712", "50713"]);
  });

  // The Wave 2 objective is revealed as the stage 505007 reveals it (the verb RevealWaveObjective); the one Suspect set aside is the random one.
  const bossed = (effects: readonly Effect[], layout: Layout = {}): { state: ScenarioState; ctx: ReturnType<ReturnType<typeof table>>["ctx"] } => {
    const made = table(effects)({ mirror: {}, setAside: ["506071", "50709"], deck: ["treachery"], ...layout });
    const state = { ...made.state, mirror: { ...made.state.mirror!, modules: { wave2: idOf(made.state, "506071") } } };
    const done = finish({ state: runInstruction(made, state, { verb: "RevealWaveObjective", wave: "wave2" }), steps: [] }, made.ctx);
    return { state: syncConstants(done.state, made.ctx), ctx: made.ctx };
  };

  lineSpec("506071:B:1", "When Revealed adds a random set-aside Suspect to the staging area, even though it cannot have attachments, and attaches The Boss to it", (effects) => {
    const { state } = bossed(effects);
    expect(cardOf(state, "50709").zone).toBe("staging");
    expect(cardOf(state, "506071").host).toBe(idOf(state, "50709"));
  });

  // FAULT: the card prints that the attached enemy gets +3 hit points Per Player (13 for the Suspect of 10, 16 with two players); revealed as the stage reveals it The Boss lies faceup, so its back-side text is never active and the enemy keeps its printed hit points.
  it.fails("506071:B:1 the attached enemy gets +3 hit points Per Player", () => {
    for (const seats of [1, 2] as const) {
      const { state, ctx } = bossed(EFFECTS, { seats });
      expect(statOf(state, ctx.cards, "50709", "hitPoints")).toBe(10 + 3 * seats);
    }
  });

  // FAULT: the card prints "Forced: after a player raises their threat from a card effect, they retreat 2"; revealed as the stage reveals it The Boss lies faceup, so its back-side Forced effect never runs and Sneak Attack's raise of 5 retreats nothing.
  it.fails("506071:B:1 Forced: after a player raises their threat from a card effect they retreat 2", () => {
    const { state, ctx } = bossed(EFFECTS, { deck: ["treachery", "treachery"] });
    const steps: EngineStep[] = [];
    const done = finish({ state: revealFromTop(state, ctx, "506090", steps).state, steps }, ctx, answering("dh1").pick).state;
    expect([done.seats[0]?.threat, progressOn(done, STAGE)]).toEqual([33, 2]);
  });

  // FAULT: the card prints "Forced: when attached enemy is destroyed, remove The Boss from the game"; revealed as the stage reveals it The Boss lies faceup, so its back-side Forced effect never runs and it stays attached.
  it.fails("506071:B:1 Forced: when the attached enemy is destroyed The Boss is removed from the game", () => {
    const { state, ctx } = bossed(EFFECTS);
    const steps: EngineStep[] = [];
    const announced = finish({ state: settle(fireForced({ ...state, window: null }, { trigger: "enemyDestroyed", seat: 0, cardId: idOf(state, "50709") }, ctx, steps), ctx, steps), steps }, ctx).state;
    expect(cardOf(announced, "506071").zone).toBe("removed");
  });
});
