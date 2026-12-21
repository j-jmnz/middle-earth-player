// Rules: rr.travel, rr.cost, rr.forced, rr.when-revealed, rr.shadow-effects, alep.the-mirror-of-galadriel-retreat, alep.the-mirror-of-galadriel-active-location, alep.faq-the-mirror-of-galadriel-the-one-ring (data/rules/entries.json); ledger lines of The Mirror of Galadriel (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md)
import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, drive, fightEnemy, finish, idOf, opened, opening, revealFromTop, send, statOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

// The second part of the audit of The Mirror of Galadriel written from the printed lines (the Minas Tirith locations, Clouds Over Pelennor and the Set 2 treacheries): each test plays the moment the card prints and again without the records of its line, where it must fail.
// The stand-ins are dh1 and dh2 (Defense 2, Attack 2, 6 hit points) of the first seat and dh3 of the second; f3 is an enemy of Attack 1. The One Ring lies on dh1 unless a test says otherwise.
const ID = "the-mirror-of-galadriel";
const STAGE = "505005";
const SIEGE = "505019";
const RING: Layout["attached"] = [{ code: "505044", to: "dh1" }];
const table = (effects: readonly Effect[], extra: readonly string[] = []) => (layout: Layout) => tableFromLayout(ID, layout, { effects, extra });
const cardOf = (state: ScenarioState, code: string) => state.cards[idOf(state, code)]!;
const progressOn = (state: ScenarioState, code: string): number => cardOf(state, code).progress ?? 0;
const damageOn = (state: ScenarioState, code: string): number => Object.values(state.cards).find((card) => card.code === code)?.damage ?? 0;

type Extra = { extra?: readonly string[]; round?: number };
const travelTable = (effects: readonly Effect[], layout: Layout, code: string, options: Extra = {}) => tableFromLayout(ID, { phase: "Travel", mirror: {}, ...layout, staging: [SIEGE, code, "place", ...(layout.staging ?? [])] }, { effects, ...options });
const travelled = (effects: readonly Effect[], layout: Layout, code: string, picks: readonly string[] = [], options: Extra = {}) => {
  const made = travelTable(effects, layout, code, options);
  const run = send(opened(made), { type: "Travel", locationId: idOf(made.state, code) }, made.ctx);
  return finish(run, made.ctx, answering(...picks).pick).state;
};

describe("The Minas Tirith locations' Travel effects", () => {
  lineSpec("505047:A:1", "raises your threat by 2; the Ring-lord player may exhaust The One Ring to have you search your deck for an ally with 0 Attack or 0 Defense and put it into play", (effects) => {
    // Two players and a second location keep the travel phase open for the second player, so the first player's state is read before the refresh phase.
    const layout: Layout = { seats: 2, attached: RING, deckOf: ["302040", "ally"] };
    const extra = { extra: ["302040"] };
    const searched = travelled(effects, layout, "505047", ["exhaust"], extra);
    expect([searched.seats[0]?.threat, cardOf(searched, "505044").exhausted, cardOf(searched, "302040").zone, cardOf(searched, "ally").zone]).toEqual([30, true, "play", "deck"]);
    const declined = travelled(effects, layout, "505047", ["decline"], extra);
    expect([declined.seats[0]?.threat, cardOf(declined, "505044").exhausted, cardOf(declined, "302040").zone]).toEqual([30, false, "deck"]);
    // An exhausted Ring cannot pay: only the raise.
    const spent = travelled(effects, { ...layout, exhaustedCards: ["505044"] }, "505047", ["exhaust"], extra);
    expect([spent.seats[0]?.threat, cardOf(spent, "302040").zone]).toEqual([30, "deck"]);
    // With two players the Ring-lord player (the second seat) chooses, and the traveler raises the threat, searches and controls the ally.
    const asked: number[] = [];
    const made = travelTable(effects, { seats: 2, attached: [{ code: "505044", to: "dh3" }], deckOf: ["302040"] }, "505047", extra);
    const run = send(opened(made), { type: "Travel", locationId: idOf(made.state, "505047") }, made.ctx);
    const two = finish(run, made.ctx, (state) => { if (state.window?.kind === "choose") asked.push(state.window.seat); return "exhaust"; }).state;
    expect([asked[0], two.seats[0]?.threat, two.seats[1]?.threat, cardOf(two, "302040").zone, cardOf(two, "302040").controller]).toEqual([1, 30, 28, "play", 0]);
  });

  lineSpec("505048:A:1", "Travel: raise your threat by 2 and deal 1 damage to an enemy engaged with you, or 3 when the Ring-lord player exhausts The One Ring", (effects) => {
    // The Dark-wight (148013) has 7 hit points.
    const layout: Layout = { seats: 2, attached: RING, engaged: ["148013"] };
    const hit = travelled(effects, layout, "505048", ["decline"]);
    expect([hit.seats[0]?.threat, damageOn(hit, "148013"), cardOf(hit, "505044").exhausted]).toEqual([30, 1, false]);
    const hard = travelled(effects, layout, "505048", ["exhaust"]);
    expect([hard.seats[0]?.threat, damageOn(hard, "148013"), cardOf(hard, "505044").exhausted]).toEqual([30, 3, true]);
  });

  // An enemy engages the first player in the encounter phase by choice (an Engage intent the engine offers).
  const engaging = (effects: readonly Effect[], layout: Layout): ScenarioState => {
    const made = tableFromLayout(ID, { phase: "Encounter", mirror: {}, ...layout, staging: ["50724", SIEGE, ...(layout.staging ?? [])] }, { effects });
    return finish(send(opened(made), { type: "Engage", enemyId: idOf(made.state, "50724") }, made.ctx), made.ctx).state;
  };

  lineSpec("505048:A:1", "while Contested Courtyard is your active location, after an enemy engages you, retreat 1; not while it lies in the staging area or another location is active", (effects) => {
    const active = engaging(effects, { active: "505048" });
    expect([progressOn(active, "505048"), progressOn(active, STAGE)]).toEqual([1, 0]);
    expect(progressOn(engaging(effects, { staging: ["505048"] }), STAGE)).toBe(0);
    expect(progressOn(engaging(effects, { active: "506078", staging: ["505048"] }), "506078")).toBe(0);
    expect(progressOn(engaging(effects, {}), STAGE)).toBe(0);
  });

  lineSpec("505049:A:1", "raises your threat by 2; the Ring-lord player may exhaust The One Ring to have you search your deck for a non-unique Weapon or Armor attachment and attach it to a character you control", (effects) => {
    // Blade of Gondolin (Weapon, non-unique) and Andúril (Weapon, unique) are in the deck: only the Blade is offered.
    const layout: Layout = { seats: 2, attached: RING, deckOf: ["01039", "306191"] };
    const extra = { extra: ["01039", "306191"] };
    const searched = travelled(effects, layout, "505049", ["exhaust"], extra);
    expect([searched.seats[0]?.threat, cardOf(searched, "505044").exhausted, cardOf(searched, "01039").zone, searched.cards[cardOf(searched, "01039").host ?? ""]?.zone, cardOf(searched, "306191").zone]).toEqual([30, true, "play", "heroes", "deck"]);
    const declined = travelled(effects, layout, "505049", ["decline"], extra);
    expect([declined.seats[0]?.threat, cardOf(declined, "01039").zone]).toEqual([30, "deck"]);
  });

  lineSpec("505051:A:1", "raises your threat by 2; the Ring-lord player may exhaust The One Ring to have you search your deck for a Mount attachment and attach it to a character you control", (effects) => {
    // Bree Pony attaches to a Hobbit: Frodo is the hero it goes on.
    const layout: Layout = { seats: 2, attached: RING, heroes: ["02025"], deckOf: ["303075", "01039"] };
    const extra = { extra: ["02025", "303075", "01039"] };
    const searched = travelled(effects, layout, "505051", ["exhaust"], extra);
    expect([searched.seats[0]?.threat, cardOf(searched, "505044").exhausted, searched.cards[cardOf(searched, "303075").host ?? ""]?.code, cardOf(searched, "01039").zone]).toEqual([30, true, "02025", "deck"]);
    const declined = travelled(effects, layout, "505051", ["decline"], extra);
    expect([declined.seats[0]?.threat, cardOf(declined, "303075").zone]).toEqual([30, "deck"]);
  });

  lineSpec("505051:A:2", "Shadow: discard a Mount attachment you control, or the attacking enemy gets +2 Attack; with no Mount only the Attack", (effects) => {
    const mounted: Layout = { mirror: {}, heroes: ["02025"], attached: [{ code: "303075", to: "02025" }] };
    const fought = (layout: Layout, pick: string) => fightEnemy(table(effects, ["02025", "303075"]), "505051", "f3", layout, { pick: answering(pick).pick });
    const discarded = fought(mounted, "discard").run.state;
    expect([cardOf(discarded, "303075").zone, damageOn(discarded, "dh1")]).toEqual(["discard", 0]);
    // Attack 1 and 2 is 3 against Defense 2: 1 damage.
    const boosted = fought(mounted, "attack").run.state;
    expect([cardOf(boosted, "303075").zone, damageOn(boosted, "dh1")]).toEqual(["play", 1]);
    expect(damageOn(fought({ mirror: {} }, "discard").run.state, "dh1")).toBe(1);
  });
});

// The treachery is revealed from the top of the encounter deck by the first player, `picks` answer its choices in order, and the table is read afterwards (constants synced).
const revealed = (effects: readonly Effect[], code: string, layout: Layout, picks: readonly string[] = [], extra: readonly string[] = []) => {
  const made = table(effects, extra)({ mirror: {}, ...layout });
  const steps: EngineStep[] = [];
  const start = revealFromTop(made.state, made.ctx, code, steps).state;
  const done = finish({ state: start, steps }, made.ctx, answering(...picks).pick);
  return { state: syncConstants(done.state, made.ctx), steps: done.steps, ctx: made.ctx };
};
const revealCount = (steps: readonly EngineStep[]): number => steps.filter((step) => step.kind === "reveal").length;
const resourcesOf = (state: ScenarioState): number => ["dh1", "dh2", "dh3"].reduce((sum, code) => sum + (Object.values(state.cards).find((card) => card.code === code)?.resources ?? 0), 0);

describe("Clouds Over Pelennor", () => {
  lineSpec("505053:A:2", "the players as a group discard X resources (X the locations in the staging area), or as many as they have; with none discarded it gains surge", (effects) => {
    const clouds = (layout: Layout) => revealed(effects, "505053", { deck: ["treachery"], ...layout });
    // Two locations and 2 resources held: both are discarded, and no surge.
    const exact = clouds({ staging: ["place", "place"], heroResources: 1 });
    expect([resourcesOf(exact.state), revealCount(exact.steps)]).toEqual([0, 1]);
    // Two locations and 4 resources: the players discard 2 of them.
    expect(resourcesOf(clouds({ staging: ["place", "place"], heroResources: 2 }).state)).toBe(2);
    // Three locations and 2 resources: all they hold, no surge.
    const fewer = clouds({ staging: ["place", "place", "place"], heroResources: 1 });
    expect([resourcesOf(fewer.state), revealCount(fewer.steps)]).toEqual([0, 1]);
    // No location in the staging area, or no resource on a hero: nothing is discarded and the card gains surge (the next card is revealed).
    expect(revealCount(clouds({ heroResources: 1 }).steps)).toBe(2);
    const none = clouds({ staging: ["place"] });
    expect([resourcesOf(none.state), revealCount(none.steps)]).toEqual([0, 2]);
  });
});

describe("Distrust of the Big Folk and Shoddy Defenses", () => {
  lineSpec("506081:A:1", "When Revealed: exhaust the ready character with the highest Defense, which cannot ready until the end of the combat phase", (effects) => {
    // The Grey Companion (Defense 3) is the character with the highest Defense; the heroes have Defense 2.
    const layout: Layout = { play: ["306190"], deck: ["treachery"] };
    const done = revealed(effects, "506081", layout, [], ["306190"]);
    expect([cardOf(done.state, "306190").exhausted, cardOf(done.state, "dh1").exhausted]).toEqual([true, false]);
    // The heroes are exhausted too when the Companion already is: the highest Defense left is a hero's (a tie of 2: the first player chooses).
    const spent = revealed(effects, "506081", { ...layout, exhaustedCards: ["306190"] }, ["dh2"], ["306190"]);
    expect([cardOf(spent.state, "dh1").exhausted, cardOf(spent.state, "dh2").exhausted]).toEqual([false, true]);
    // Nothing is ready: nothing is exhausted and nothing fails.
    const nothing = revealed(effects, "506081", { ...layout, exhaustedCards: ["306190", "dh1", "dh2"] }, [], ["306190"]);
    expect(nothing.state.lost).toBeFalsy();
  });

  lineSpec("506081:A:1", "the exhausted character readies again in the refresh phase after the combat phase", (effects) => {
    const made = table(effects, ["306190"])({ phase: "Combat", mirror: {}, play: ["306190"], deck: ["treachery", "treachery"] });
    const steps: EngineStep[] = [];
    const done = finish({ state: revealFromTop(made.state, made.ctx, "506081", steps).state, steps }, made.ctx).state;
    expect(cardOf(done, "306190").exhausted).toBe(true);
    const resumed = drive(made, opened(made, { ...done, ...opening("Combat") }), (state) => state.phase === "Refresh" || state.round > 1);
    expect(cardOf(resumed.state, "306190").exhausted).toBe(false);
  });

  // The shadow card is dealt to f3, which attacks the first player; `pick` takes the options of the choices the attack opens.
  const shadowed = (effects: readonly Effect[], shadow: string, layout: Layout, picks: readonly string[], extra: readonly string[] = []) => fightEnemy(table(effects, extra), shadow, "f3", { mirror: {}, ...layout }, { pick: answering(...picks).pick });

  lineSpec("506081:A:2", "Shadow: the defending character is no longer defending, so the attack is undefended or another character defends", (effects) => {
    // f3 has Attack 1: dh1 (Defense 2) would take nothing; with dh1 no longer defending the attack is undefended and the hero chosen takes 1 damage.
    const done = shadowed(effects, "506081", {}, []).run.state;
    expect(damageOn(done, "dh1") + damageOn(done, "dh2")).toBe(1);
  });

  lineSpec("506082:A:2", "Shadow: for each attachment on the defending character either discard it or retreat 2", (effects) => {
    const layout: Layout = { attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] };
    const discarded = shadowed(effects, "506082", layout, ["discard", "discard"]).run.state;
    expect([Object.values(discarded.cards).filter((card) => card.code === "attachment" && card.zone === "discard").length, progressOn(discarded, STAGE)]).toEqual([2, 0]);
    const retreated = shadowed(effects, "506082", layout, ["retreat", "retreat"]).run.state;
    expect([Object.values(retreated.cards).filter((card) => card.code === "attachment" && card.zone === "discard").length, progressOn(retreated, STAGE)]).toEqual([0, 4]);
    // An attachment on another character is left alone, and a defender with none has nothing to resolve.
    const other = shadowed(effects, "506082", { attached: [{ code: "attachment", to: "dh2" }] }, ["retreat"]).run.state;
    expect([cardOf(other, "attachment").zone, progressOn(other, STAGE)]).toEqual(["play", 0]);
  });

  lineSpec("506082:A:1", "When Revealed: the player who controls the most attachments discards each or retreats 1 for it; with 3 or fewer it gains surge, with more it does not", (effects) => {
    const four: Layout = { deck: ["treachery"], attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh2" }, { code: "attachment", to: "dh2" }] };
    const kept = revealed(effects, "506082", four, ["retreat", "retreat", "discard", "discard"]);
    expect([Object.values(kept.state.cards).filter((card) => card.code === "attachment" && card.zone === "discard").length, progressOn(kept.state, STAGE), revealCount(kept.steps)]).toEqual([2, 2, 1]);
    const three: Layout = { deck: ["treachery"], attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }, { code: "attachment", to: "dh2" }] };
    expect(revealCount(revealed(effects, "506082", three, ["retreat"]).steps)).toBe(2);
    // No attachment at all: nothing to resolve and the card gains surge.
    expect(revealCount(revealed(effects, "506082", { deck: ["treachery"] }).steps)).toBe(2);
  });
});

describe("The wave treacheries of the four directions and Word of Command", () => {
  lineSpec("506083:A:1", "each player with a Northwest, North or Northeast active location places the top 2 cards of their deck facedown, engaged, as Undead enemies of 1 Threat, 1 Attack, 1 Defense and 1 hit point; if none is placed it gains surge", (effects) => {
    const placed = revealed(effects, "506083", { active: "506077", deck: ["treachery"], deckOf: ["ally", "event", "filler"] });
    const engaged = placed.state.seats[0]?.engaged ?? [];
    expect(engaged).toHaveLength(2);
    expect(revealCount(placed.steps)).toBe(1);
    const first = placed.state.cards[engaged[0] ?? ""];
    expect([first?.face, ["attack", "defense", "hitPoints", "threat"].map((stat) => modifiedStat(placed.state, first!, stat as "attack", placed.ctx.cards))]).toEqual(["down", [1, 1, 1, 1]]);
    // No such active location, or an empty deck: no card is placed and it gains surge.
    expect([revealCount(revealed(effects, "506083", { active: "505048", deck: ["treachery"], deckOf: ["ally", "event"] }).steps), revealed(effects, "506083", { active: "505048", deck: ["treachery"], deckOf: ["ally", "event"] }).state.seats[0]?.engaged.length]).toEqual([2, 0]);
    expect(revealCount(revealed(effects, "506083", { active: "506077", deck: ["treachery"] }).steps)).toBe(2);
  });

  lineSpec("506085:A:1", "each player with a Southwest, South or Southeast active location draws 1 card then raises their threat by the cards in their hand; with no raise of 3 or more it gains surge", (effects) => {
    const dunlendings = (layout: Layout) => revealed(effects, "506085", { active: "506079", deck: ["treachery"], ...layout });
    // 2 cards and the drawn one: 3 in hand, a raise of 3, no surge.
    const three = dunlendings({ hand: ["event", "event"], deckOf: ["ally"] });
    expect([three.state.seats[0]?.threat, three.state.seats[0]?.hand.length, revealCount(three.steps)]).toEqual([31, 3, 1]);
    // 1 card and the drawn one: a raise of 2, so it gains surge.
    const two = dunlendings({ hand: ["event"], deckOf: ["ally"] });
    expect([two.state.seats[0]?.threat, revealCount(two.steps)]).toEqual([30, 2]);
    // Another direction (West Farthing, Southwest too, is not used here): Contested Courtyard has none, so nothing is drawn or raised.
    const none = dunlendings({ active: "505048", hand: ["event", "event"], deckOf: ["ally"] });
    expect([none.state.seats[0]?.threat, none.state.seats[0]?.hand.length, revealCount(none.steps)]).toEqual([28, 2, 2]);
  });

  lineSpec("506086:A:1", "each player with a Northwest, West or Southwest active location moves 1 resource from each hero to an enemy; enemies get +1 Attack for each resource on them; with none moved it gains surge", (effects) => {
    const corsairs = (layout: Layout) => revealed(effects, "506086", { active: "506080", staging: ["f3"], deck: ["treachery"], ...layout });
    const moved = corsairs({ heroResources: 1 });
    expect([cardOf(moved.state, "f3").resources, resourcesOf(moved.state), revealCount(moved.steps)]).toEqual([2, 0, 1]);
    // No resource on a hero, no such active location, or no enemy in play: nothing moves and it gains surge.
    expect(revealCount(corsairs({}).steps)).toBe(2);
    const wrong = corsairs({ active: "505048", heroResources: 1 });
    expect([cardOf(wrong.state, "f3").resources, resourcesOf(wrong.state), revealCount(wrong.steps)]).toEqual([0, 2, 2]);
    expect(revealCount(corsairs({ staging: [], heroResources: 1 }).steps)).toBe(2);
  });

  lineSpec("506091:A:2", "the player who revealed it searches the encounter deck (not its discard pile) for the enemy with the highest Attack and reveals it, then shuffles", (effects) => {
    // The Barrow-wight (Attack 5) is in the discard pile; the Footpad (4) is the highest Attack in the deck.
    const done = revealed(effects, "506091", { deck: ["f3", "50724", "treachery"], discard: ["148011"] });
    expect(cardOf(done.state, "50724").zone).not.toBe("encounterDeck");
    expect(done.steps.some((step) => step.kind === "reveal" && step.cardId === idOf(done.state, "50724"))).toBe(true);
    expect([cardOf(done.state, "f3").zone, cardOf(done.state, "148011").zone]).toEqual(["encounterDeck", "encounterDiscard"]);
  });

  // FAULT: the card prints "enemies get +1 Attack for each resource token on them" (Attack 1 and 3 tokens: 4); the engine gives each enemy a flat +1 (Attack 2) whatever the tokens on it.
  it.fails("506086:A:1 until the end of the round enemies get +1 Attack for each resource token on them", () => {
    const done = revealed(EFFECTS, "506086", { active: "506080", staging: [{ code: "f3", resources: 3 }], deck: ["treachery"] });
    expect(statOf(done.state, done.ctx.cards, "f3", "attack")).toBe(4);
  });
});
