import { expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { updateCard } from "../../../rules/core/state.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { pick } from "../../../../test/harness/pick.ts";
import { addStandIns, allyCard, drive, fightEnemy, finish, idOf, legalIntents, legalTargets, opened, opening, revealFromTop, revealedTop, send, statOf, tableFromLayout, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";

// Test helper file. The Minas Tirith locations and the treacheries of Gondor that need a rule of their own (505045 to 505061) of The Mirror of Galadriel, tested from the printed line (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md).
const ID = "the-mirror-of-galadriel";
const ACTIVE = "505049";
const ACTIVE2 = "505052";
const FACE_B = new Set(["505020"]);
// Goblin Spearman, an enemy of the Core-set era with no text that changes its Attack while engaged.
const FOE = "03031";

function build(layout: Layout, effects: readonly Effect[], extra: readonly string[] = [], round?: number) {
  const made = tableFromLayout(ID, { mirror: {}, ...layout }, { effects, extra, ...(round != null ? { round } : {}) });
  addStandIns(made.cards, ["mild"]);
  let state = made.state;
  for (const card of Object.values(state.cards)) if (FACE_B.has(card.code)) state = updateCard(state, card.id, { face: "B" });
  return { ...made, state: syncConstants(state, made.ctx) };
}

const progressOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? 0;


// Both heroes of the seat quest and the quest is played to its end; a response of the Ring-lord takes `ring` and is answered by it.
function questThrough(made: ReturnType<typeof build>, ring = "decline"): Run {
  let run = send(opened(made), { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
  run = send(run, { type: "Pass" }, made.ctx);
  for (let guard = 0; guard < 20 && run.state.phase === "Quest"; guard += 1) {
    const trigger = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Trigger");
    if (run.state.window?.kind === "choose") run = send(run, { type: "Choose", optionId: run.state.window.options.includes(ring) ? ring : (run.state.window.options[0] ?? "") }, made.ctx);
    else if (trigger?.type === "Trigger" && ring === "exhaust") run = send(run, { type: "Trigger", cardId: trigger.cardId, effectId: trigger.effectId }, made.ctx);
    else run = send(run, { type: "Pass" }, made.ctx);
  }
  return run;
}

lineSpec("505045:A:1", "Walls of Rammas: while it is your active location, you must optionally engage the enemies Siege of Middle-earth's Forced effect reveals", (effects) => {
  // Siege reveals the top card of the Wave 1 deck at the staging step; the player optionally engages it.
  const revealed = (active: string) => {
    const made = build({ phase: "Quest", staging: ["505019"], active, piles: { wave1Deck: ["03031"] }, mirror: { current: "wave1" } }, effects, ["03031"]);
    const run = send(opened(made), { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
    return { made, run: send(run, { type: "Pass" }, made.ctx) };
  };
  const walls = revealed("505045");
  expect(walls.run.state.window?.kind).not.toBe("choose");
  expect(walls.run.state.seats[0]?.engaged.map((id) => walls.run.state.cards[id]?.code)).toContain("03031");
  // With another active location the player may engage or stay.
  const other = revealed(ACTIVE);
  expect(other.run.state.window?.kind === "choose" ? other.run.state.window.options : []).toEqual(["engage", "stay"]);
  expect(other.run.state.seats[0]?.engaged.length).toBe(0);
});

lineSpec("505045:A:1", "Walls of Rammas: when it is explored, the Ring-lord player may exhaust The One Ring to ignore the Forced effect of The Ring Comes to Gondor for this location", (effects) => {
  const explored = (answer: string) => {
    const made = build({ staging: ["505020"], active: { code: "505045", progress: 1 }, attached: [{ code: "505044", to: "dh1" }] }, effects);
    const run = questThrough(made, answer);
    return { run, tokens: statOf(run.state, made.cards, "505020", "threat"), exhausted: run.state.cards[idOf(run.state, "505044")]?.exhausted };
  };
  // Walls of Rammas has Threat 2: The Ring Comes to Gondor places 2 Threat tokens, unless the Ring is exhausted for the Response.
  const declined = explored("decline");
  expect(declined.exhausted).toBe(false);
  expect(declined.tokens).toBe(2);
  const ignored = explored("exhaust");
  expect(ignored.exhausted).toBe(true);
  expect(ignored.tokens).toBe(0);
});

lineSpec("505046:A:1", "The Great Gate: while it is your active location, enemies engaged with you get -1 Attack; while it is in the victory display, players cannot travel to Level 0 locations", (effects) => {
  const attackOf = (layout: Layout, seat = 0): number => {
    const made = build({ seats: layout.seats ?? 1, engaged: [{ code: FOE, seat }], ...layout }, effects, [FOE]);
    return statOf(made.state, made.cards, FOE, "attack");
  };
  const base = attackOf({ active: ACTIVE });
  expect(attackOf({ active: "505046" })).toBe(base - 1);
  // The Gate lying in the staging area is no active location.
  expect(attackOf({ active: ACTIVE, staging: ["505046"] })).toBe(base);
  // With two players the Gate is the active location of one: only the enemies engaged with that player lose the Attack.
  expect(attackOf({ seats: 2, active: "505046", mirror: { second: ACTIVE2 } }, 0)).toBe(base - 1);
  expect(attackOf({ seats: 2, active: "505046", mirror: { second: ACTIVE2 } }, 1)).toBe(base);
  // In the victory display the Gate bars the Level 0 locations (Walls of Rammas), not the other levels (Old Guesthouse, Level 2).
  const targets = (layout: Layout) => {
    const made = build({ phase: "Travel", staging: ["505045", "505047"], ...layout, active: undefined as never }, effects);
    return legalTargets(opened(made).state, { type: "Travel" }, made.ctx).map((id) => made.state.cards[id]?.code);
  };
  expect(targets({ victory: ["505046"] })).toEqual(["505047"]);
  expect(targets({}).sort()).toEqual(["505045", "505047"]);
});

it("505046:A:1 The Great Gate with two players: the enemies engaged with the player whose active location it is get -1 Attack", () => {
  const made = build({ seats: 2, active: ACTIVE, engaged: [{ code: FOE, seat: 1 }], mirror: { second: "505046" } }, EFFECTS, [FOE]);
  const plain = build({ seats: 2, active: ACTIVE, engaged: [{ code: FOE, seat: 1 }], mirror: { second: ACTIVE2 } }, EFFECTS, [FOE]);
  expect(statOf(made.state, made.cards, FOE, "attack")).toBe(statOf(plain.state, plain.cards, FOE, "attack") - 1);
});

// The choice that is open takes `taking` when it is offered, the first option otherwise.
function picker(taking: string) {
  const offered: (readonly string[])[] = [];
  return { offered, pick: (state: ScenarioState): string => {
    const window = state.window;
    const options = window?.kind === "choose" ? window.options : [];
    offered.push(options);
    return options.includes(taking) ? taking : (options[0] ?? "");
  } };
}

// Man Every Wall! lies revealed in the Travel phase and every player declines to travel: the phase ends and its delayed effect runs; the first player takes the first option of each choice.
function endOfTravel(layout: Layout, effects: readonly Effect[]) {
  const made = build({ phase: "Travel", ...layout }, effects);
  const state = revealedTop(made, "505055");
  const run = drive(made, opened(made, { ...state, ...opening("Travel") }), (current) => current.phase !== "Travel");
  return { made, state: finish(run, made.ctx).state };
}

lineSpec("505055:A:2", "Man Every Wall!: at the end of the travel phase it is discarded and 1 progress is placed on each location in play, 1 more on each location in the staging area when a player has no active location", (effects) => {
  // Every player has an active location: 1 progress on the active location and on the location in the staging area.
  const all = endOfTravel({ staging: ["505052"], active: ACTIVE }, effects);
  expect(progressOn(all.state, ACTIVE)).toBe(1);
  expect(progressOn(all.state, "505052")).toBe(1);
  expect(all.state.cards[idOf(all.state, "505055")]?.zone).toBe("encounterDiscard");
  // The only player has no active location: 2 progress on the location in the staging area.
  const none = endOfTravel({ staging: ["505052"] }, effects);
  expect(progressOn(none.state, "505052")).toBe(2);
});

lineSpec("505055:A:2", "Man Every Wall! with two players: one player with no active location adds 1 progress on each location in the staging area", (effects) => {
  const one = endOfTravel({ seats: 2, staging: ["505052"], active: ACTIVE }, effects);
  expect(progressOn(one.state, ACTIVE)).toBe(1);
  expect(progressOn(one.state, "505052")).toBe(2);
  const both = endOfTravel({ seats: 2, staging: ["505052"], active: ACTIVE, mirror: { second: ACTIVE2 } }, effects);
  expect(progressOn(both.state, ACTIVE)).toBe(1);
  expect(progressOn(both.state, "505052")).toBe(1);
});

lineSpec("505055:A:3", "Man Every Wall!: Shadow: Either retreat 2 or the attacking enemy makes an additional attack against you after this one", (effects) => {
  const fought = (taking: string) => {
    const choice = picker(taking);
    const fight = fightEnemy((layout: Layout) => build(layout, effects), "505055", "mild", { active: ACTIVE, deck: ["505055", "f0", "f0", "f0"] }, { pick: choice.pick });
    return { fight, choice, attacks: fight.run.steps.filter((step) => step.kind === "attack").length };
  };
  const back = fought("retreat");
  expect(back.choice.offered[0]).toEqual(["retreat", "attack"]);
  expect(progressOn(back.fight.run.state, ACTIVE)).toBe(2);
  expect(back.attacks).toBe(1);
  // An additional attack after this one.
  const again = fought("attack");
  expect(progressOn(again.fight.run.state, ACTIVE)).toBe(0);
  expect(again.attacks).toBe(2);
});

const heroesLeft = (state: ScenarioState): string[] => Object.values(state.cards).filter((card) => card.zone === "heroes").map((card) => card.code).sort();

lineSpec("505052:A:1", "Tower of Ecthelion: from round 5 the next player with an opportunity to travel must travel here, if able", (effects) => {
  const options = (round: number) => {
    const made = build({ phase: "Travel", staging: ["505052", "505047"] }, effects, [], round);
    const state = opened(made).state;
    return { targets: legalTargets(state, { type: "Travel" }, made.ctx).map((id) => state.cards[id]?.code).sort(), declines: legalIntents(state, made.ctx).some((intent) => intent.type === "DeclineTravel") };
  };
  for (const round of [5, 6]) expect(options(round)).toEqual({ targets: ["505052"], declines: false });
  for (const round of [4, 7]) expect(options(round)).toEqual({ targets: ["505047", "505052"], declines: true });
});

lineSpec("505052:A:1", "Tower of Ecthelion: after it is explored, the player who traveled to it discards a hero they control; explored in the staging area, the first player does; the copies of Fall Back! in play are not resolved", (effects) => {
  // Explored as the active location: the traveler discards a hero (the first one offered).
  const active = questThrough(build({ active: { code: ACTIVE2, progress: 1 } }, effects));
  expect(heroesLeft(active.state).length).toBe(1);
  // The same quest on a location that is no Tower: no hero is discarded.
  const other = questThrough(build({ active: { code: "place", progress: 1 } }, effects));
  expect(heroesLeft(other.state).length).toBe(2);
  // Explored in the staging area (Man Every Wall! places the last progress): the first player discards a hero, and Fall Back! stays.
  const staged = endOfTravel({ staging: [{ code: ACTIVE2, progress: 4 }, "505054"], active: ACTIVE }, effects);
  expect(heroesLeft(staged.state).length).toBe(1);
  expect(staged.state.cards[idOf(staged.state, "505054")]?.zone).toBe("staging");
  // Two players, the second player is the first player: that player's hero goes, not the other player's.
  const second = endOfTravel({ seats: 2, firstPlayer: 1, staging: [{ code: ACTIVE2, progress: 4 }], active: ACTIVE }, effects);
  expect(heroesLeft(second.state)).toEqual(["dh1", "dh2"]);
});

lineSpec("505054:A:2", "Fall Back!: when revealed it is added to the staging area; the next time a location is explored it is discarded and a location with a higher Level is revealed from the encounter deck or discard pile; only 1 copy triggers per explored location", (effects) => {
  const revealed = revealedTop(build({ deck: ["treachery", "treachery"] }, effects), "505054");
  expect(revealed.cards[idOf(revealed, "505054")]?.zone).toBe("staging");
  // Barracks (Level 4) is explored: Fall Back! is discarded, the Level 6 location comes out of the deck and the Level 0 location stays in it.
  const found = questThrough(build({ staging: ["505054"], active: { code: ACTIVE, progress: 3 }, deck: ["treachery", "505045", "505051", "treachery", "treachery"] }, effects));
  expect(found.state.cards[idOf(found.state, "505054")]?.zone).toBe("encounterDiscard");
  expect(found.state.cards[idOf(found.state, "505051")]?.zone).toBe("staging");
  expect(found.state.cards[idOf(found.state, "505045")]?.zone).toBe("encounterDeck");
  // The discard pile is searched too.
  const pile = questThrough(build({ staging: ["505054"], active: { code: ACTIVE, progress: 3 }, deck: ["treachery", "505045", "treachery", "treachery"], discard: ["505052"] }, effects));
  expect(pile.state.cards[idOf(pile.state, "505052")]?.zone).toBe("staging");
  // Two copies: one location is explored, so one copy triggers and one location is revealed.
  const twice = questThrough(build({ staging: ["505054", "505054"], active: { code: ACTIVE, progress: 3 }, deck: ["treachery", "505050", "505051", "treachery", "treachery"] }, effects));
  const copies = Object.values(twice.state.cards).filter((card) => card.code === "505054").map((card) => card.zone).sort();
  expect(copies).toEqual(["encounterDiscard", "staging"]);
  expect(["505050", "505051"].filter((code) => twice.state.cards[idOf(twice.state, code)]?.zone === "staging").length).toBe(1);
});

lineSpec("505050:A:1", "Guard Tower: it gets +X quest points, X the Defense of the attached ally; Travel: raise your threat by 2 and attach an ally from your hand to it; when it is explored, discard the attached ally", (effects) => {
  const traveled = (card: string) => {
    const made = build({ phase: "Travel", staging: ["505050"], hand: [card] }, effects);
    made.cards.set("tough", allyCard("tough", 1, { defense: 3 }));
    const run = send(opened(made), { type: "Travel", locationId: idOf(made.state, "505050") }, made.ctx);
    return { made, run };
  };
  const tough = traveled("tough");
  const tower = idOf(tough.run.state, "505050");
  // The card raises the threat by 2 (the refresh phase that follows raises it by 1 more).
  expect(tough.run.steps.flatMap((step) => (step.kind === "threat" && "effect" in step.cause ? [step.amount] : []))).toEqual([2]);
  expect(tough.run.state.cards[idOf(tough.run.state, "tough")]?.host).toBe(tower);
  expect(tough.run.state.seats[0]?.hand.length).toBe(0);
  // Printed quest points 1 and the ally's Defense 3 (an ally with Defense 1 makes 2).
  expect(statOf(tough.run.state, tough.made.cards, "505050", "questPoints")).toBe(4);
  expect(statOf(traveled("ally").run.state, traveled("ally").made.cards, "505050", "questPoints")).toBe(2);
  // Both heroes quest (Willpower 4): the location is explored and the ally is discarded.
  const quested = send(send({ state: { ...tough.run.state, ...opening("Quest") }, steps: [] }, { type: "Commit", cardIds: [tough.made.hero, tough.made.hero2] }, tough.made.ctx), { type: "Pass" }, tough.made.ctx);
  expect(quested.state.cards[tower]?.zone).not.toBe("activeLocation");
  expect(quested.state.cards[idOf(quested.state, "tough")]?.zone).toBe("discard");
});

const totalDamage = (state: ScenarioState): number => Object.values(state.cards).filter((card) => card.zone === "heroes").reduce((sum, card) => sum + card.damage, 0);

lineSpec("505056:A:1", "Weak Spot: When Revealed: the last player retreats 5 and may raise their threat by X and distribute X damage among their characters to reduce that retreat by X", (effects) => {
  const revealed = (layout: Layout, taking: string) => {
    const made = build(layout, effects, ["505056"]);
    const choice = picker(taking);
    const steps: EngineStep[] = [];
    const state = finish({ state: revealFromTop(made.state, made.ctx, "505056", steps).state, steps }, made.ctx, choice.pick).state;
    return { made, choice, state };
  };
  // X is 2: threat +2, 2 damage, retreat 3 on Barracks.
  const two = revealed({ active: ACTIVE }, "x2");
  expect(two.choice.offered[0]).toEqual(["x0", "x1", "x2", "x3", "x4", "x5"]);
  expect(two.state.seats[0]?.threat).toBe(30);
  expect(totalDamage(two.state)).toBe(2);
  expect(progressOn(two.state, ACTIVE)).toBe(3);
  // X is 0, no active location: the full retreat 5 goes on the main quest.
  const none = revealed({}, "x0");
  expect(none.state.seats[0]?.threat).toBe(28);
  expect(totalDamage(none.state)).toBe(0);
  expect(none.state.cards[none.state.questStage ?? ""]?.progress).toBe(5);
});

lineSpec("505056:A:1", "Weak Spot with two players: the last player is the one who retreats, raises their threat and takes the damage", (effects) => {
  const made = build({ seats: 2, active: ACTIVE, mirror: { second: ACTIVE2 } }, effects, ["505056"]);
  const choice = picker("x2");
  const steps: EngineStep[] = [];
  const state = finish({ state: revealFromTop(made.state, made.ctx, "505056", steps).state, steps }, made.ctx, choice.pick).state;
  expect(state.seats[1]?.threat).toBe(30);
  expect(state.seats[0]?.threat).toBe(28);
  expect(state.cards[idOf(state, "dh3")]?.damage).toBe(2);
  expect(progressOn(state, ACTIVE2)).toBe(3);
  expect(progressOn(state, ACTIVE)).toBe(0);
});

lineSpec("505056:A:2", "Weak Spot: Shadow: Attacking enemy gets +3 Attack; you may retreat by X to reduce this value by X", (effects) => {
  const defended = (taking: string) => {
    const choice = picker(taking);
    const fight = fightEnemy((layout: Layout) => build(layout, effects), "505056", "mild", { active: ACTIVE }, { pick: choice.pick });
    return { fight, choice, damage: fight.run.state.cards[fight.made.hero]?.damage ?? 0 };
  };
  // Attack 3 and 3 more is 6 against Defense 2: 4 damage. Retreat 2: Attack 4, 2 damage, 2 progress.
  const none = defended("x0");
  expect(none.choice.offered[0]).toEqual(["x0", "x1", "x2", "x3"]);
  expect(none.damage).toBe(4);
  expect(progressOn(none.fight.run.state, ACTIVE)).toBe(0);
  const two = defended("x2");
  expect(two.damage).toBe(2);
  expect(progressOn(two.fight.run.state, ACTIVE)).toBe(2);
});

lineSpec("505061:A:2", "Tribute to the Dark Lord: When Revealed: the player discards half, rounded up, of the characters they control with the most common printed Trait, deserter characters first", (effects) => {
  const revealed = (play: readonly string[], layout: Layout = {}) => {
    const made = build({ play, ...layout }, effects, [...play, "505061"]);
    const steps: EngineStep[] = [];
    const state = finish({ state: revealFromTop(made.state, made.ctx, "505061", steps).state, steps }, made.ctx).state;
    return Object.values(state.cards).filter((card) => play.includes(card.code) && card.zone === "discard").map((card) => card.code).sort();
  };
  // Warrior is on 3 of the 4 characters (Gondorian Spearman, Longbeard Orc Slayer, Brok Ironfist; Beravor is a Ranger): half of 3 rounded up is 2.
  const three = revealed(["01029", "01018", "01019", "01012"]);
  expect(three.length).toBe(2);
  expect(three).not.toContain("01012");
  // The most common Trait is Warrior (4), Dwarf is on 2: half of 4 is 2.
  expect(revealed(["01029", "01018", "01019", "01011"]).length).toBe(2);
  // One character with the Trait: half rounded up is 1.
  expect(revealed(["01029"])).toEqual(["01029"]);
  // With Sauron in play the characters with 0 or 1 Willpower are deserters: Spearman and Longbeard Orc Slayer (0 Willpower) go before Brok Ironfist (2 Willpower).
  expect(revealed(["01029", "01018", "01019"], { staging: ["505057"] })).toEqual(["01018", "01029"]);
});

// The player who revealed the card chooses (rr.the-word-choose): the Trait among tied ones, and which characters of the half go once the deserters are gone.
lineSpec("505061:A:2", "Tribute to the Dark Lord: the player chooses which characters with the Trait go (deserters first), and the Trait among tied ones", (effects) => {
  const revealed = (play: readonly string[], answer: (state: ScenarioState) => string, layout: Layout = {}) => {
    const made = build({ play, ...layout }, effects, [...play, "505061"]);
    const steps: EngineStep[] = [];
    const state = finish({ state: revealFromTop(made.state, made.ctx, "505061", steps).state, steps }, made.ctx, answer).state;
    return Object.values(state.cards).filter((card) => play.includes(card.code) && card.zone === "discard").map((card) => card.code).sort();
  };
  // Three Warriors, half rounded up is 2: the player names the two that go, not the first two in play.
  expect(revealed(["01029", "01018", "01019"], pick("01019", "01029"))).toEqual(["01019", "01029"]);
  expect(revealed(["01029", "01018", "01019"], pick("01018", "01019"))).toEqual(["01018", "01019"]);
  // Sauron makes the characters with 0 or 1 Willpower deserters (Spearman, Longbeard Orc Slayer): they go first, and the player chooses the one of the half left among the others.
  expect(revealed(["01029", "01018", "01019", "01011"], pick("01011", "01019"), { staging: ["505057"] })).toEqual(["01018", "01029"]);
  // Two characters share no Trait, so every Trait is the most common one: the player chooses the Trait, and half of the characters with it go.
  expect(revealed(["01015", "01016"], pick("Scout"))).toEqual(["01016"]);
  expect(revealed(["01015", "01016"], pick("Dúnedain"))).toEqual(["01015"]);
});
