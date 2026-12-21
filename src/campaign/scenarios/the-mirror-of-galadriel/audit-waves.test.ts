import { expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { updateCard } from "../../../rules/core/state.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { hasTrait } from "../../../rules/interpret/conditions.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { addStandIns, allyCard, drive, enemyCard, fightEnemy, finish, idOf, opened, revealFromTop, revealedTop, send, statOf, tableFromLayout, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";

// Test helper file. The audit of the Commander lines of the Wave objectives (505022 to 505040, side B) of The Mirror of Galadriel, tested from the printed line (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md).
// Retreat X puts X progress on the player's active location (alep.the-mirror-of-galadriel-retreat). The cards of side B lie faceB, as a flipped Wave objective does.
const ID = "the-mirror-of-galadriel";
const ACTIVE = "505049";
const ACTIVE2 = "505052";
const FACE_B = new Set(["505022", "505023", "505024", "505025", "505026", "505027", "505028", "505030", "505032", "505033", "505034", "505035", "505036", "505037", "505040"]);
const FOES: Readonly<Record<string, readonly string[]>> = { orc: ["Orc"], dunland: ["Dunland"], creature: ["Creature"], ghoul: ["Undead"], harad: ["Harad"], frail: ["Creature"] };

// The table of a layout with an active location, the stand-in enemies (an engagement cost of 10, Attack 3, Defense 1) and every Commander lying on side B.
function build(layout: Layout, effects: readonly Effect[], extra: readonly string[] = []) {
  const made = tableFromLayout(ID, { active: ACTIVE, mirror: {}, ...layout }, { effects, extra });
  for (const [code, traits] of Object.entries(FOES)) made.cards.set(code, enemyCard(code, { traits, threat: 1, engagementCost: 10, attack: code === "frail" ? 1 : 3, defense: 1, health: 20 }));
  addStandIns(made.cards, ["mild"]);
  let state = made.state;
  for (const card of Object.values(state.cards)) if (FACE_B.has(card.code)) state = updateCard(state, card.id, { face: "B" });
  return { ...made, state: syncConstants(state, made.ctx) };
}

const progressOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? 0;
const threatOf = (state: ScenarioState, seat = 0): number => state.seats[seat]?.threat ?? 0;
const kindOf = (state: ScenarioState): string | undefined => state.window?.kind;

/** The open choice offers `id`; it is taken. */
function choose(run: Run, ctx: Parameters<typeof send>[2], id: string): Run {
  const window = run.state.window;
  expect(window?.kind).toBe("choose");
  expect(window?.kind === "choose" ? window.options : []).toContain(id);
  return send(run, { type: "Choose", optionId: id }, ctx);
}

const engage = (run: Run, ctx: Parameters<typeof send>[2], code: string): Run => send(run, { type: "Engage", enemyId: idOf(run.state, code) }, ctx);

lineSpec("505023:B:2", "Torsea Stanomir: after a player optionally engages an enemy they raise their threat by 3 or retreat 2", (effects) => {
  const taken = (id: string) => {
    const made = build({ phase: "Encounter", staging: ["505023", "mild"] }, effects);
    return { made, run: choose(engage(opened(made), made.ctx, "mild"), made.ctx, id) };
  };
  const raise = taken("threat");
  expect(threatOf(raise.run.state)).toBe(31);
  expect(progressOn(raise.run.state, ACTIVE)).toBe(0);
  const back = taken("retreat");
  expect(threatOf(back.run.state)).toBe(28);
  expect(progressOn(back.run.state, ACTIVE)).toBe(2);
  // An enemy that engages by the engagement check is not optionally engaged: no choice.
  const made = build({ phase: "Encounter", staging: ["505023", "mild"] }, effects);
  const checked = send(opened(made), { type: "DeclineEngage" }, made.ctx);
  expect(kindOf(checked.state)).not.toBe("choose");
  expect(threatOf(checked.state)).toBe(28);
  expect(progressOn(checked.state, ACTIVE)).toBe(0);
});

lineSpec("505023:B:2", "Torsea Stanomir with two players: the player who engaged retreats on their own active location", (effects) => {
  const made = build({ seats: 2, phase: "Encounter", staging: ["505023", "mild"], mirror: { second: ACTIVE2 } }, effects);
  let run = send(opened(made), { type: "DeclineEngage" }, made.ctx);
  run = engage(run, made.ctx, "mild");
  expect(run.state.cards[idOf(run.state, "mild")]?.controller).toBe(1);
  run = choose(run, made.ctx, "retreat");
  expect(progressOn(run.state, ACTIVE2)).toBe(2);
  expect(progressOn(run.state, ACTIVE)).toBe(0);
});

// The choices a fight opens: `picks` records the options of each, and `taking` is the one it takes.
function picker(taking: string) {
  const offered: (readonly string[])[] = [];
  return { offered, pick: (state: ScenarioState): string => {
    const window = state.window;
    const options = window?.kind === "choose" ? window.options : [];
    offered.push(options);
    return options.includes(taking) ? taking : (options[0] ?? "");
  } };
}

const heroDamage = (state: ScenarioState, heroId: string): number => state.cards[heroId]?.damage ?? 0;

lineSpec("505024:B:2", "Saltod: a blank shadow card flipped in an attack, the defender deals one more shadow card or retreats 2", (effects) => {
  const attack = (taking: string, shadow: string, enemy = "mild") => {
    const choice = picker(taking);
    const fight = fightEnemy((layout: Layout) => build(layout, effects), shadow, enemy, { staging: ["505024"], deck: [shadow, "505053", "f0", "f0"] }, { pick: choice.pick });
    return { fight, choice };
  };
  const retreat = attack("retreat", "f0");
  expect(retreat.choice.offered).toEqual([["shadow", "retreat"]]);
  expect(progressOn(retreat.fight.run.state, ACTIVE)).toBe(2);
  expect(retreat.fight.run.state.encounterDeck.length).toBe(3);
  // One more shadow card is dealt: the second card (Clouds Over Pelennor, with a shadow effect) leaves the deck too, and nothing retreats.
  const more = attack("shadow", "f0");
  expect(progressOn(more.fight.run.state, ACTIVE)).toBe(0);
  expect(more.fight.run.state.encounterDeck.length).toBe(2);
  // A shadow card with a shadow effect is no blank card.
  const printed = attack("retreat", "505053");
  expect(printed.choice.offered).toEqual([]);
  expect(progressOn(printed.fight.run.state, ACTIVE)).toBe(0);
});

lineSpec("505024:B:2", "Saltod with two players: the defending player retreats on their own active location", (effects) => {
  const choice = picker("retreat");
  const fight = fightEnemy((layout: Layout) => build(layout, effects), "f0", "mild", { seats: 2, staging: ["505024"], engaged: [{ code: "mild", seat: 1 }], mirror: { second: ACTIVE2 } }, { pick: choice.pick, defender: (made) => made.seat1Hero ?? "" });
  expect(choice.offered.length).toBe(1);
  expect(progressOn(fight.run.state, ACTIVE2)).toBe(2);
  expect(progressOn(fight.run.state, ACTIVE)).toBe(0);
});

lineSpec("505026:B:2", "Tharu: after a player draws any number of cards, that player retreats 1", (effects) => {
  const made = build({ phase: "Combat", staging: ["505026"], deckOf: ["filler", "filler"], hand: [] }, effects);
  const done = drive(made, opened(made), (state) => state.phase === "Planning");
  expect(done.state.seats[0]?.hand.length).toBe(1);
  expect(progressOn(done.state, ACTIVE)).toBe(1);
  // A player with an empty deck draws no cards.
  const empty = build({ phase: "Combat", staging: ["505026"], hand: [] }, effects);
  const none = drive(empty, opened(empty), (state) => state.phase === "Planning");
  expect(none.state.seats[0]?.hand.length).toBe(0);
  expect(progressOn(none.state, ACTIVE)).toBe(0);
});

lineSpec("505026:B:2", "Tharu with two players: only the player who drew retreats", (effects) => {
  const made = build({ seats: 2, phase: "Combat", staging: ["505026"], deckOf: [{ code: "filler", seat: 1 }, { code: "filler", seat: 1 }], hand: [], mirror: { second: ACTIVE2 } }, effects);
  const done = drive(made, opened(made), (state) => state.phase === "Planning");
  expect(done.state.seats[1]?.hand.length).toBe(1);
  expect(done.state.seats[0]?.hand.length).toBe(0);
  expect(progressOn(done.state, ACTIVE2)).toBe(1);
  expect(progressOn(done.state, ACTIVE)).toBe(0);
});

lineSpec("505028:B:2", "Shelob's Spawn: after a character takes combat damage from a Creature enemy, its controller retreats 2", (effects) => {
  const fought = (enemy: string) => fightEnemy((layout: Layout) => build(layout, effects), "f0", enemy, { staging: ["505028"] });
  const hit = fought("creature");
  expect(heroDamage(hit.run.state, hit.made.hero)).toBe(1);
  expect(progressOn(hit.run.state, ACTIVE)).toBe(2);
  // No damage is taken: no retreat. Damage from an enemy that is no Creature: no retreat.
  const blocked = fought("frail");
  expect(heroDamage(blocked.run.state, blocked.made.hero)).toBe(0);
  expect(progressOn(blocked.run.state, ACTIVE)).toBe(0);
  const other = fought("orc");
  expect(heroDamage(other.run.state, other.made.hero)).toBe(1);
  expect(progressOn(other.run.state, ACTIVE)).toBe(0);
});

lineSpec("505028:B:2", "Shelob's Spawn with two players: the controller of the damaged character retreats", (effects) => {
  const fight = fightEnemy((layout: Layout) => build(layout, effects), "f0", "creature", { seats: 2, staging: ["505028"], engaged: [{ code: "creature", seat: 1 }], mirror: { second: ACTIVE2 } }, { defender: (made) => made.seat1Hero ?? "" });
  expect(progressOn(fight.run.state, ACTIVE2)).toBe(2);
  expect(progressOn(fight.run.state, ACTIVE)).toBe(0);
});

lineSpec("505032:B:2", "Chief Turch: after a player declares an attack against a Dunland enemy, they retreat half the cards in their hand, rounded up", (effects) => {
  const attacked = (enemy: string, hand: number, attackers: readonly string[]) => {
    const made = build({ phase: "PlayerAttacks", staging: ["505032"], engaged: [enemy], hand: Array.from({ length: hand }, () => "filler") }, effects);
    const run = opened(made);
    const ids = attackers.map((code) => idOf(run.state, code));
    return send(run, { type: "DeclareAttackers", enemyId: idOf(run.state, enemy), attackerIds: ids }, made.ctx);
  };
  // 3 cards in hand: half is 1.5, rounded up 2. Two attackers make one attack: one retreat.
  expect(progressOn(attacked("dunland", 3, ["dh1"]).state, ACTIVE)).toBe(2);
  expect(progressOn(attacked("dunland", 3, ["dh1", "dh2"]).state, ACTIVE)).toBe(2);
  expect(progressOn(attacked("dunland", 4, ["dh1"]).state, ACTIVE)).toBe(2);
  // An attack against an enemy that is no Dunland enemy: no retreat.
  expect(progressOn(attacked("orc", 3, ["dh1"]).state, ACTIVE)).toBe(0);
});

lineSpec("505032:B:2", "Chief Turch with two players: the player who attacks retreats on their own active location, by their own hand", (effects) => {
  const made = build({ seats: 2, phase: "PlayerAttacks", staging: ["505032"], engaged: [{ code: "dunland", seat: 1 }], hand: [{ code: "filler", seat: 1 }, { code: "filler", seat: 1 }, { code: "filler", seat: 1 }, { code: "filler", seat: 0 }], mirror: { second: ACTIVE2 } }, effects);
  const run = send(opened(made), { type: "DeclineAttack" }, made.ctx);
  expect(run.state.activeSeat).toBe(1);
  const attacked = send(run, { type: "DeclareAttackers", enemyId: idOf(run.state, "dunland"), attackerIds: [idOf(run.state, "dh3")] }, made.ctx);
  expect(progressOn(attacked.state, ACTIVE2)).toBe(2);
  expect(progressOn(attacked.state, ACTIVE)).toBe(0);
});

lineSpec("505033:B:2", "Grípswatch the Flayer: after a player declares a hero as a defender against an Orc enemy, they retreat 2 or the enemy gets +2 Attack for that attack", (effects) => {
  const defended = (taking: string, enemy: string, options: { ally?: true } = {}) => {
    const choice = picker(taking);
    const fight = fightEnemy((layout: Layout) => build(layout, effects), "f0", enemy, { staging: ["505033"], ...(options.ally ? { play: ["ally"] } : {}) }, { pick: choice.pick, ...(options.ally ? { defender: (made) => idOf(made.state, "ally") } : {}) });
    return { fight, choice, hero: fight.made.hero };
  };
  const retreat = defended("retreat", "orc");
  expect(retreat.choice.offered).toEqual([["retreat", "attack"]]);
  expect(progressOn(retreat.fight.run.state, ACTIVE)).toBe(2);
  expect(heroDamage(retreat.fight.run.state, retreat.hero)).toBe(1);
  // +2 Attack: Attack 3 + 2 against Defense 2 is 3 damage.
  const stronger = defended("attack", "orc");
  expect(progressOn(stronger.fight.run.state, ACTIVE)).toBe(0);
  expect(heroDamage(stronger.fight.run.state, stronger.hero)).toBe(3);
  // The bonus lasts for that attack only.
  expect(stronger.fight.run.state.modifiers.filter((modifier) => modifier.stat === "attack" && modifier.amount === 2)).toEqual([]);
  // An enemy that is no Orc enemy, and a defender that is no hero: no choice.
  expect(defended("retreat", "mild").choice.offered).toEqual([]);
  expect(defended("retreat", "orc", { ally: true }).choice.offered).toEqual([]);
});

lineSpec("505034:B:2", "Dreaded Gravelord: after an Undead enemy engages a player, that player exhausts a character with 2 or more Willpower or retreats 2", (effects) => {
  const engaged = (enemy: string, layout: Layout = {}) => {
    const made = build({ phase: "Encounter", staging: ["505034", enemy], ...layout }, effects);
    return { made, run: send(opened(made), { type: "DeclineEngage" }, made.ctx) };
  };
  const retreat = engaged("ghoul");
  expect(retreat.run.state.window?.kind === "choose" ? retreat.run.state.window.options : []).toEqual(["exhaust", "retreat"]);
  const done = choose(retreat.run, retreat.made.ctx, "retreat");
  expect(progressOn(done.state, ACTIVE)).toBe(2);
  expect(retreat.made.state.cards[retreat.made.hero]?.exhausted).toBe(false);
  // Exhaust: the character the player picks, no retreat.
  const exhaust = engaged("ghoul");
  const asked = choose(exhaust.run, exhaust.made.ctx, "exhaust");
  const picked = choose(asked, exhaust.made.ctx, idOf(asked.state, "dh2"));
  expect(picked.state.cards[idOf(picked.state, "dh2")]?.exhausted).toBe(true);
  expect(picked.state.cards[idOf(picked.state, "dh1")]?.exhausted).toBe(false);
  expect(progressOn(picked.state, ACTIVE)).toBe(0);
  // No ready character with 2 or more Willpower (the heroes lie exhausted, the ally has 1 Willpower): only the retreat.
  const weak = engaged("ghoul", { exhaustedCards: ["dh1", "dh2"], play: ["ally"] });
  expect(weak.run.state.window?.kind === "choose" ? weak.run.state.window.options : []).not.toContain("exhaust");
  // An enemy that is no Undead enemy engages: no choice.
  expect(kindOf(engaged("orc").run.state)).not.toBe("choose");
});

lineSpec("505040:B:2", "Anzu, Horse-blood Drinker: after a player raises their threat by any amount, they retreat by the same amount", (effects) => {
  // Watcher in the Wood raises each player's threat by the number of their questing characters.
  const raised = (layout: Layout) => {
    const made = build({ staging: ["505040"], ...layout }, effects, ["05051"]);
    return revealedTop(made, "05051");
  };
  const two = raised({ committed: ["dh1", "dh2"] });
  expect(threatOf(two)).toBe(30);
  expect(progressOn(two, ACTIVE)).toBe(2);
  const one = raised({ committed: ["dh1"] });
  expect(threatOf(one)).toBe(29);
  expect(progressOn(one, ACTIVE)).toBe(1);
  // No amount is raised: no retreat.
  const none = raised({});
  expect(threatOf(none)).toBe(28);
  expect(progressOn(none, ACTIVE)).toBe(0);
});

lineSpec("505040:B:2", "Anzu with two players: each player retreats by their own raise, on their own active location", (effects) => {
  // The Watcher counts the questing characters of every player: 3 raise both threats by 3.
  const made = build({ seats: 2, staging: ["505040"], committed: ["dh1", "dh2", "dh3"], mirror: { second: ACTIVE2 } }, effects, ["05051"]);
  const state = revealedTop(made, "05051");
  expect(threatOf(state, 0)).toBe(31);
  expect(threatOf(state, 1)).toBe(31);
  expect(progressOn(state, ACTIVE)).toBe(3);
  expect(progressOn(state, ACTIVE2)).toBe(3);
});

lineSpec("505022:B:2", "Arûk Rhaín: to declare a character as a defender against an Orc enemy, the defending player spends 1 resource or retreats 3", (effects) => {
  const defended = (taking: string, enemy: string, resources: number) => {
    const choice = picker(taking);
    const fight = fightEnemy((layout: Layout) => build(layout, effects), "f0", enemy, { staging: ["505022"], heroResources: resources }, { pick: choice.pick });
    const pool = Object.values(fight.run.state.cards).filter((card) => card.zone === "heroes").reduce((sum, card) => sum + card.resources, 0);
    return { fight, choice, pool };
  };
  const spent = defended("spend", "orc", 1);
  expect(spent.choice.offered[0]).toEqual(["spend", "retreat"]);
  expect(spent.pool).toBe(1);
  expect(progressOn(spent.fight.run.state, ACTIVE)).toBe(0);
  const back = defended("retreat", "orc", 1);
  expect(back.pool).toBe(2);
  expect(progressOn(back.fight.run.state, ACTIVE)).toBe(3);
  // No hero holds a resource: the only way to pay is to retreat.
  const poor = defended("retreat", "orc", 0);
  expect(poor.choice.offered.flat()).not.toContain("spend");
  expect(progressOn(poor.fight.run.state, ACTIVE)).toBe(3);
  // The defender is declared in each case, and an enemy that is no Orc enemy costs nothing.
  const free = defended("retreat", "mild", 1);
  expect(free.choice.offered).toEqual([]);
  expect(free.pool).toBe(2);
  expect(progressOn(free.fight.run.state, ACTIVE)).toBe(0);
});

lineSpec("505024:B:1", "Saltod, Orc Captain: X is 3 plus 2 Per Player; an Orc enemy is dealt no more than 3 shadow cards", (effects) => {
  const one = build({ staging: ["505024"] }, effects);
  expect(statOf(one.state, one.cards, "505024", "hitPoints")).toBe(5);
  const two = build({ seats: 2, staging: ["505024"] }, effects);
  expect(statOf(two.state, two.cards, "505024", "hitPoints")).toBe(7);
  // Blank shadow cards chain (505024:B:2): an Orc enemy stops at 3 shadow cards, any other enemy goes on.
  const flipped = (enemy: string) => {
    const choice = picker("shadow");
    const fight = fightEnemy((layout: Layout) => build(layout, effects), "f0", enemy, { staging: ["505024"], deck: Array.from({ length: 8 }, () => "f0") }, { pick: choice.pick });
    return 8 - fight.run.state.encounterDeck.length;
  };
  expect(flipped("orc")).toBe(3);
  expect(flipped("mild")).toBeGreaterThan(3);
});

// FAULT: the card prints that removing a time token from the quest due to an Orc card effect retreats 2 instead; Orc Hunter's "remove 1 time counter from the current quest" (RemoveTimeFromQuest) still removes the token and nothing retreats, as the replacement reads only RemoveTimeCounters with no target, which no card uses for the quest.
it.fails("505025:B:2 Zaca, Hunter of Whispers: a player who would remove a time token due to an Orc card effect retreats 2 instead", () => {
  const made = build({ staging: ["505025"], stage: "505006", timeCounters: 3 }, EFFECTS, ["07039"]);
  const choice = picker("time");
  const steps: EngineStep[] = [];
  const state = finish({ state: revealFromTop(made.state, made.ctx, "07039", steps).state, steps }, made.ctx, choice.pick).state;
  expect(choice.offered[0]).toEqual(["reveal", "time"]);
  expect(state.cards[state.questStage ?? ""]?.resources).toBe(3);
  expect(progressOn(state, ACTIVE)).toBe(2);
});

lineSpec("505027:B:1", "The Southron Champion: X is 3 plus 2 Per Player; a player who would remove progress from the main quest due to a Harad enemy's Forced effect retreats by the same amount instead", (effects) => {
  const one = build({ staging: ["505027"] }, effects);
  expect(statOf(one.state, one.cards, "505027", "hitPoints")).toBe(5);
  const two = build({ seats: 2, staging: ["505027"] }, effects);
  expect(statOf(two.state, two.cards, "505027", "hitPoints")).toBe(7);
  const attacked = (taking: string, place: Layout) => {
    const choice = picker(taking);
    const fight = fightEnemy((layout: Layout) => build(layout, effects, ["16015"]), "f0", "16015", { progress: 3, ...place }, { pick: choice.pick });
    const state = fight.run.state;
    return { choice, quest: state.cards[state.questStage ?? ""]?.progress ?? 0, state };
  };
  // The Umbar Sentry's Forced effect removes 1 progress from the main quest: the player retreats 1 instead, with the Champion in play or in the victory display.
  for (const place of [{ staging: ["505027"] }, { victory: ["505027"] }]) {
    const removed = attacked("progress", place);
    expect(removed.choice.offered[0]).toEqual(["progress", "attack"]);
    expect(removed.quest).toBe(3);
    expect(progressOn(removed.state, ACTIVE)).toBe(1);
  }
  // The other option removes nothing and retreats nothing.
  const stronger = attacked("attack", { staging: ["505027"] });
  expect(stronger.quest).toBe(3);
  expect(progressOn(stronger.state, ACTIVE)).toBe(0);
});

lineSpec("505028:B:1", "Shelob's Spawn: X is 3 plus 2 Per Player; each active location gains the Dark trait", (effects) => {
  const one = build({ staging: ["505028", "505045"] }, effects);
  expect(statOf(one.state, one.cards, "505028", "hitPoints")).toBe(5);
  const dark = (made: ReturnType<typeof build>, code: string): boolean => hasTrait(made.state, idOf(made.state, code), "Dark", made.ctx);
  expect(dark(one, ACTIVE)).toBe(true);
  // A location in the staging area is no active location.
  expect(dark(one, "505045")).toBe(false);
  const two = build({ seats: 2, staging: ["505028"], mirror: { second: ACTIVE2 } }, effects);
  expect(statOf(two.state, two.cards, "505028", "hitPoints")).toBe(7);
  expect(dark(two, ACTIVE)).toBe(true);
});

// FAULT: the card prints that each active location gains the Dark trait, and each player has an active location; the engine gives Dark to the first player's active location only, not to the second player's.
it.fails("505028:B:1 Shelob's Spawn with two players: the active location of each player gains the Dark trait", () => {
  const made = build({ seats: 2, staging: ["505028"], mirror: { second: ACTIVE2 } }, EFFECTS);
  expect(hasTrait(made.state, idOf(made.state, ACTIVE), "Dark", made.ctx)).toBe(true);
  expect(hasTrait(made.state, idOf(made.state, ACTIVE2), "Dark", made.ctx)).toBe(true);
});

lineSpec("505030:B:2", "Chieftan Shellûn: while The One Ring is ready and attached to a hero, Orc enemies get -1 Attack", (effects) => {
  const attackOf = (layout: Layout, code = "orc") => {
    const made = build({ staging: ["505030", "orc", "mild"], ...layout }, effects);
    return statOf(made.state, made.cards, code, "attack");
  };
  const ring = { attached: [{ code: "505044", to: "dh1" }] };
  expect(attackOf(ring)).toBe(2);
  // An enemy that is no Orc enemy is not affected; the Ring exhausted or not on a hero changes nothing.
  expect(attackOf(ring, "mild")).toBe(3);
  expect(attackOf({ ...ring, exhaustedCards: ["505044"] })).toBe(3);
  expect(attackOf({ staging: ["505030", "orc", "505044"] })).toBe(3);
  expect(attackOf({})).toBe(3);
  const made = build({ staging: ["505030", "orc"], ...ring }, effects);
  expect(statOf(made.state, made.cards, "505030", "hitPoints")).toBe(5);
});

lineSpec("505037:B:1", "Demitrik Osmar: X is 6 plus 4 Per Player", (effects) => {
  const one = build({ staging: ["505037"] }, effects);
  expect(statOf(one.state, one.cards, "505037", "hitPoints")).toBe(10);
  const two = build({ seats: 2, staging: ["505037"] }, effects);
  expect(statOf(two.state, two.cards, "505037", "hitPoints")).toBe(14);
});

lineSpec("505037:B:2", "Demitrik Osmar: Archery 1 Per Player", (effects) => {
  const total = (seats: 1 | 2) => {
    const made = build({ seats, phase: "Encounter", staging: ["505037"] }, effects);
    const run = drive(made, opened(made), (state) => state.window?.kind === "archery");
    const window = run.state.window;
    return window?.kind === "archery" ? window.total : 0;
  };
  expect(total(1)).toBe(1);
  expect(total(2)).toBe(2);
});

lineSpec("505037:B:3", "Demitrik Osmar: after assigning archery damage, each player retreats the amount of damage that player assigned to characters they control", (effects) => {
  const made = build({ seats: 2, phase: "Encounter", staging: ["505037"], mirror: { second: ACTIVE2 } }, effects);
  const run = drive(made, opened(made), (state) => state.window?.kind === "archery");
  expect(run.state.window?.kind).toBe("archery");
  const dealt = send(run, { type: "Distribute", assignments: [{ cardId: idOf(run.state, "dh1"), amount: 1 }, { cardId: idOf(run.state, "dh3"), amount: 1 }] }, made.ctx);
  expect(progressOn(dealt.state, ACTIVE)).toBe(1);
  expect(progressOn(dealt.state, ACTIVE2)).toBe(1);
  // One player assigns the whole total: only that player retreats.
  const alone = send(run, { type: "Distribute", assignments: [{ cardId: idOf(run.state, "dh3"), amount: 2 }] }, made.ctx);
  expect(progressOn(alone.state, ACTIVE)).toBe(0);
  expect(progressOn(alone.state, ACTIVE2)).toBe(2);
});

lineSpec("505036:B:2", "The Drowned King: after a player plays an ally with a printed cost of 2 or less, that player retreats 2", (effects) => {
  const played = (card: string) => {
    const made = build({ phase: "Planning", staging: ["505036"], hand: [card], heroResources: 3 }, effects);
    made.cards.set("two", allyCard("two", 2));
    made.cards.set("three", allyCard("three", 3));
    const run = opened(made);
    const intent = { type: "PlayCard" as const, cardId: idOf(run.state, card), payments: [{ heroId: made.hero, amount: made.cards.get(card)?.cost ?? 0 }] };
    return send(run, intent, made.ctx).state;
  };
  expect(progressOn(played("ally"), ACTIVE)).toBe(2);
  expect(progressOn(played("two"), ACTIVE)).toBe(2);
  expect(progressOn(played("three"), ACTIVE)).toBe(0);
});

lineSpec("505035:B:1", "Raider Commander: after any amount of resources is placed on an enemy engaged with a player, that player retreats by the same amount", (effects) => {
  const title = { attached: [{ code: "505035", to: "11076", encounter: true as const }] };
  // Captain Sahír places 2 resources on himself after his attack (11076:A:1), engaged with the player: retreat 2.
  const fight = fightEnemy((layout: Layout) => build(layout, effects, ["11076"]), "f0", "11076", { staging: [], ...title });
  expect(fight.run.state.cards[idOf(fight.run.state, "11076")]?.resources).toBe(2);
  expect(progressOn(fight.run.state, ACTIVE)).toBe(2);
  // Battle-Hardened places 1 resource on a Raider enemy in the staging area, engaged with no player: no retreat.
  const made = build({ staging: ["11076"], deck: ["treachery", "treachery"], ...title }, effects, ["11076", "11067"]);
  const state = revealedTop(made, "11067");
  expect(state.cards[idOf(state, "11076")]?.resources).toBe(1);
  expect(progressOn(state, ACTIVE)).toBe(0);
});
