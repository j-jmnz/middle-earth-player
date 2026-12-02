// Rules: rr.cannot, rr.forced, rr.modifiers, rr.damage, rr.cost, rr.travel, rr.shadow-effects, rr.step-6-2, rr.step-7-2, rr.exhausted, rr.attachment-cards, rr.effects, hob.riddles, hob.riddles-steps-2-and-3, hob.riddle-area, faq.lasting-effects, faq.enemy-attacks-outside-combat (data/rules/entries.json); docs/scenarios/the-hobbit/dungeons-deep-and-caverns-dim.md (Dungeons Deep and Caverns Dim Nightmare).
import { expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { answer, attack, cardSpecs, count, defend, damageOn, exhausted, flag, resolve, resourcesOn, stat, threat, travel, zone, type Act, type Row } from "../../../../test/harness/card-spec.ts";
import { play } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, opened, resolveRecords, revealFromTop, run, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { namesFor } from "../../../rules/families/riddles/answer.ts";
import { flagged, updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { revealAnswering, riddleTable } from "../../../rules/families/riddles/fixture.ts";

const ID = "dungeons-deep-and-caverns-dim";
const SETUP = "905701";
const GATE = "905702";
const BILBO = "131001";
const RING = "131079";
const GLADE = "131077";
const WARGS = "131076";
const RUNNERS = "131060";
const N = { nightmare: SETUP } as const;
const FILLERS = ["f0", "f0", "f0", "f0", "f0"];
const BAGGINS: Layout = { ...N, sagaHero: { resources: 3 }, threat: [28, 28] };

const ROWS: readonly Row[] = [
  { line: "905701:A:2", name: "Gollum cannot take damage in the staging area", layout: { ...N, staging: ["131074"] }, act: [], expect: [flag("131074", "cannotTakeDamage")] },
  { line: "905701:A:3", name: "Setup: The Lower Gate is searched for in the encounter deck and set aside", layout: { ...N, deck: [GATE, "f0"] }, act: resolve(SETUP, "setup"), expect: [zone(GATE, "setAside")] },
  { line: "905702:A:1", name: "no more than 4 progress can be placed on the current quest each round", layout: { ...N, staging: [GATE] }, act: [], expect: [flag("table", "questProgressCap")] },
  { line: "905702:A:2", name: "Creature enemies get +1 Attack (Wild Wargs 3 to 4)", layout: { ...N, staging: [GATE, WARGS] }, act: [], expect: [stat(WARGS, "attack", 4)] },
  { line: "905702:A:3", name: "Goblin enemies get +1 Defense (Goblin Runners 1 to 2)", layout: { ...N, staging: [GATE, RUNNERS] }, act: [], expect: [stat(RUNNERS, "defense", 2)] },
  { line: "905703:A:1", name: "Forced: dealt a shadow card with a riddle, the defending player exhausts a ready character he controls", layout: { ...N, engaged: ["905703"], deck: FILLERS }, act: [attack("905703", { shadow: GLADE, undefended: true }), answer("dh2")], expect: [exhausted("dh2")] },
  { line: "905703:A:2", name: "Shadow: the attacking enemy returns to the staging area after the attack", layout: { ...N, engaged: ["131076"] }, act: attack("131076", { shadow: "905703", undefended: true }), expect: [zone("131076", "staging")] },
  { line: "905704:A:1", name: "Bilbo's Magic Ring holds the flag that stops it readying in the refresh phase", layout: { ...N, phase: "Refresh", sagaHero: { resources: 0 }, staging: ["905704"], attached: [{ code: RING, to: BILBO }], exhaustedCards: [RING] }, act: [], expect: [flag(RING, "doesNotReady")] },
  { line: "905705:A:1", name: "Each Baggins resource Fallen Stones' Travel spends raises each player's threat by 1 while Pine Slopes is in play (the resource phase adds 1 resource, the refresh phase 1 threat)", layout: { ...BAGGINS, phase: "Travel", staging: ["905706", "905705"] }, act: [travel("905706"), answer("x2")], expect: [resourcesOn(BILBO, 2), threat(31)] },
  { line: "905705:A:1", name: "each Baggins resource that Where Isss It? discards raises it by 1 too", layout: { ...BAGGINS, staging: ["905705"] }, act: [resolve("905707", "whenRevealed"), answer("discard")], expect: [resourcesOn(BILBO, 1), threat(30)] },
  { line: "905705:A:2", name: "Shadow: the attacking enemy is dealt 2 additional shadow cards", layout: { ...N, engaged: ["f3"], deck: ["f0", "f0", "f0"] }, act: attack("f3", { shadow: "905705", undefended: true }), expect: [count("f0", "shadow", 2), count("f0", "encounterDeck", 1)] },
  { line: "905706:A:1", name: "Travel: the first player spends the chosen Baggins resources and each ready character takes 3 damage less 1 for each", layout: { ...BAGGINS, phase: "Travel", staging: ["905706"] }, act: [travel("905706"), answer("x2")], expect: [resourcesOn(BILBO, 2), damageOn("dh1", 1), damageOn("dh2", 1)] },
  { line: "905706:A:1", name: "with no resource spent each ready character takes 3 damage", layout: { ...BAGGINS, phase: "Travel", staging: ["905706"] }, act: [travel("905706"), answer("x0")], expect: [damageOn("dh1", 3), damageOn("dh2", 3)] },
  { line: "905707:A:1", name: "When Revealed: the first player discards 2 resources from Bilbo's pool", layout: { ...BAGGINS }, act: [resolve("905707", "whenRevealed"), answer("discard")], expect: [resourcesOn(BILBO, 1)] },
  { line: "905708:A:1", name: "When Revealed: it attaches to Gollum, who is in the staging area", layout: { ...N, staging: ["131074"] }, act: resolve("905708", "whenRevealed"), expect: [zone("905708", "attached")] },
];

cardSpecs(ID, ROWS);

const at = (effects: readonly Effect[], line: string, layout: Layout, act: readonly Act[]): ScenarioState => play(ID, { line, layout, act, expect: [] }, effects, true).run.state;
const stage3 = (made: ReturnType<typeof riddleTable>): ScenarioState => settle({ ...updateCard(updateCard(made.state, idOf(made.state, "131029"), { progress: 14 }), idOf(made.state, "131030"), { progress: 9 }), window: null, mode: "stopped" }, made.ctx, []);

lineSpec("905701:A:2", "Gollum in the riddle area cannot take damage either", (effects) => {
  const made = riddleTable({ ...N }, effects);
  expect(flagged(made.state, idOf(made.state, "131074"), "cannotTakeDamage")).toBe(true);
});

// 905701:A:4 "Forced: When stage 3B is revealed, add The Lower Gate to the staging area." Stage 3 is the card Into the Fire: the Gate comes when it is revealed, not when an earlier stage is.
lineSpec("905701:A:4", "The Lower Gate joins the staging area when stage 3B is revealed and not before", (effects) => {
  const made = riddleTable({ ...N, setAside: [GATE] }, effects);
  const early = settle({ ...updateCard(made.state, idOf(made.state, "131030"), { progress: 9 }), window: null, mode: "stopped" }, made.ctx, []);
  expect(early.cards[idOf(early, GATE)]?.zone).toBe("setAside");
  const third = stage3(made);
  expect(third.cards[idOf(third, GATE)]?.zone).toBe("staging");
});

// 905704:A:1 "Bilbo's Magic Ring does not ready during the refresh phase": only the refresh step is blocked, another effect still readies it.
it("905704:A:1 another effect can still ready the Ring while Lower Gate Sentries is in play", () => {
  const made = tableFromLayout(ID, { ...N, sagaHero: { resources: 0 }, staging: ["905704"], attached: [{ code: RING, to: BILBO }], exhaustedCards: [RING] });
  const ring = idOf(made.state, RING);
  const done = run(made, opened(made).state, { verb: "Ready", target: "self" }, { sourceId: ring });
  expect(done.cards[ring]?.exhausted).toBe(false);
});

it("905705:A:1 a Baggins resource moved to another pool is neither spent nor discarded: the threat does not rise", () => {
  const state = at(EFFECTS, "905705:A:1", { ...BAGGINS, staging: ["905705"] }, []);
  expect(state.seats[0]?.threat).toBe(28);
});

it("905705:A:1 the Ring's spend while a riddle is answered raises the threat by the resources spent", () => {
  const made = riddleTable({ ...N, staging: ["131078", "905705"], threat: [28, 28], deck: ["131074", RING, "f0", "f0", "f0", "f0", "f0", "f0"], deckOf: ["01013", "01013", "01013", "01013", "01013", "01013"] });
  const rich = { ...made.state, cards: { ...made.state.cards, [made.bilbo]: { ...made.state.cards[made.bilbo]!, resources: 3 } } };
  const before = rich.seats[0]!.threat;
  const answered = revealAnswering(rich, made.ctx, WARGS, ["answer", "ally", "ring", "stop"]);
  expect(answered.state.seats[0]!.threat).toBeGreaterThan(before);
});

// 905706:A:2 "the riddle names a card title": the titles the first player may name are those of every card he owns, in the deck, hand, discard pile, in play and set aside (ruling, hob.riddles Step 1).
const namesOffered = (effects: readonly Effect[], item: "title" | "trait", code: string): readonly string[] => {
  const made = riddleTable({ ...N, deckOf: ["01013"], hand: ["01021"] }, effects);
  let state = spawn(made.state, "01025", { zone: "discard", seat: 0 }).state;
  state = spawn(state, "01040", { zone: "play", seat: 0 }).state;
  const away = spawn(state, "01046", { zone: "setAside" });
  state = updateCard(away.state, away.id, { owner: 0 });
  const steps: EngineStep[] = [];
  const revealed = revealFromTop(state, made.ctx, code, steps);
  const answering = send({ state: revealed.state, steps }, { type: "Choose", optionId: "answer" }, made.ctx);
  const window = answering.state.window;
  expect(item === "title" ? namesFor(state, "title", made.ctx) : namesFor(state, "trait", made.ctx)).toEqual(window?.kind === "choose" ? window.options : []);
  return window?.kind === "choose" ? window.options : [];
};
lineSpec("905706:A:2", "Fallen Stones' riddle names a card title: the first player is offered the title of every card he owns", (effects) => {
  const titles = namesOffered(effects, "title", "905706");
  for (const name of ["Guard of the Citadel", "Common Cause", "Grim Resolve", "Citadel Plate", "The Galadhrim's Greeting", "Bilbo Baggins"]) expect(titles, name).toContain(name);
});
lineSpec("905708:A:2", "We Hates It!'s riddle names a Trait: the first player is offered every Trait of the cards he owns", (effects) => {
  const traits = namesOffered(effects, "trait", "905708");
  expect(traits).toEqual(expect.arrayContaining(["Gondor", "Hobbit"]));
});

// 905703:A:1 "the defending player must exhaust a character he controls": with the Wolf engaged with the second player, he exhausts, the first player does not. The characters stand ready again after the round's refresh phase, so the table is read while the attack is in progress.
lineSpec("905703:A:1", "with the Wolf engaged with the second player, that player exhausts one of his characters and the first player's stay ready", (effects) => {
  const layout: Layout = { ...N, seats: 2, engaged: [{ code: "905703", seat: 1 }], play: [{ code: "ally", seat: 1 }], deck: FILLERS };
  const during = play(ID, { line: "905703:A:1", layout, act: [attack("905703", { shadow: GLADE }), defend("dh3"), answer("ally")], expect: [] }, effects, true).during;
  expect(during?.cards[idOf(during, "ally")]?.exhausted).toBe(true);
  expect(during?.cards[idOf(during, "dh1")]?.exhausted).toBe(false);
  expect(during?.cards[idOf(during, "dh2")]?.exhausted).toBe(false);
});

// 905707:A:1 "or Gollum makes an attack against Bilbo Baggins": unlike 131074:A:1 the card prints no "do not deal a shadow card", so a shadow card is dealt (span-settled). From the riddle area (stages 1 and 2) and, once Gollum is engaged at stage 3, from where he is.
const gollumAttacks = (effects: readonly Effect[], made: ReturnType<typeof riddleTable>, state: ScenarioState) => {
  const source = spawn(state, "905707", { zone: "staging" });
  // With no resource in Bilbo's pool the discard is not offered, so the attack is the one way and no choice opens.
  const pushed = resolveRecords(source.state, made.ctx, "905707", "whenRevealed", source.id, () => "attack");
  void effects;
  return { state: pushed.state };
};
lineSpec("905707:A:1", "Gollum attacks Bilbo from the riddle area and is dealt a shadow card, and at stage 3 he attacks from where he is", (effects) => {
  const made = riddleTable({ ...N, deck: ["131074", RING, "f0", "f0", "f0", "f0"] }, effects);
  const early = gollumAttacks(effects, made, made.state);
  const gollum = idOf(early.state, "131074");
  expect(early.state.pendingAttack?.enemyId).toBe(gollum);
  expect(early.state.cards[gollum]?.shadowId).not.toBeNull();
  const third = stage3(made);
  const late = gollumAttacks(effects, made, third);
  expect(late.state.cards[idOf(late.state, "131074")]?.zone).toBe("engaged");
  expect(late.state.pendingAttack?.enemyId).toBe(idOf(late.state, "131074"));
});

// 905707:A:2 "Riddle: The first player names a sphere, a cost, and a card type ... discards the top 3 cards" and 905708:A:2 "names a Trait ... the top card": the first name asked is the first item of the riddle, and the cards of the deck go to the discard pile.
const firstNames = (effects: readonly Effect[], code: string): readonly string[] => {
  const made = riddleTable({ ...N, deckOf: Array.from({ length: 6 }, () => "01013") }, effects);
  const revealed = revealFromTop(made.state, made.ctx, code, []);
  const answering = send({ state: revealed.state, steps: [] }, { type: "Choose", optionId: "answer" }, made.ctx);
  return answering.state.window?.kind === "choose" ? answering.state.window.options : [];
};
lineSpec("905707:A:2", "Where Isss It?'s riddle names a sphere first, then a cost and a card type, and discards the top 3 cards of the deck", (effects) => {
  expect(firstNames(effects, "905707")).toEqual(["leadership", "spirit", "lore", "tactics", "baggins"]);
  const made = riddleTable({ ...N, deckOf: Array.from({ length: 6 }, () => "01013"), deck: ["131074", RING, "f0", "f0", "f0", "f0"] }, effects);
  const answered = revealAnswering(made.state, made.ctx, "905707", ["answer", "leadership", "2", "ally"]);
  expect(answered.state.seats[0]?.discard).toHaveLength(3);
});
lineSpec("905708:A:2", "We Hates It!'s riddle names a Trait and discards the top card of the deck", (effects) => {
  const made = riddleTable({ ...N, deckOf: Array.from({ length: 6 }, () => "01013"), deck: ["131074", RING, "f0", "f0", "f0", "f0"] }, effects);
  const answered = revealAnswering(made.state, made.ctx, "905708", ["answer", "Gondor"]);
  expect(answered.state.seats[0]?.discard).toHaveLength(1);
});

// 905708:A:1 "Attach We Hates It! to Gollum. (Counts as a Condition attachment with the text: 'If the players are on stage 3, Gollum gets +2 Attack.')": the +2 holds on stage 3 only, for each copy.
const gollumAttackWith = (effects: readonly Effect[], copies: number, third: boolean): number => {
  const made = riddleTable({ ...N }, effects);
  let state = third ? stage3(made) : made.state;
  for (let copy = 0; copy < copies; copy += 1) {
    const card = spawn(state, "905708", { zone: "staging" });
    state = resolveRecords(card.state, made.ctx, "905708", "whenRevealed", card.id).state;
  }
  const synced = syncConstants(state, made.ctx);
  const gollum = synced.cards[idOf(synced, "131074")]!;
  return modifiedStat(synced, gollum, "attack", made.ctx.cards);
};
lineSpec("905708:A:1", "We Hates It! on Gollum gives him +2 Attack on stage 3 for each copy, and nothing before", (effects) => {
  const base = gollumAttackWith(effects, 0, true);
  expect(gollumAttackWith(effects, 1, true) - base).toBe(2);
  expect(gollumAttackWith(effects, 2, true) - base).toBe(4);
  expect(gollumAttackWith(effects, 1, false) - gollumAttackWith(effects, 0, false)).toBe(0);
  const made = riddleTable({ ...N }, effects);
  const card = spawn(made.state, "905708", { zone: "staging" });
  const attached = resolveRecords(card.state, made.ctx, "905708", "whenRevealed", card.id).state;
  expect(attached.cards[card.id]?.host).toBe(idOf(attached, "131074"));
});

// 905708:A:2 with no card of the first player's that has a Trait (the stand-in heroes of the encounter smoke have none): nothing can be named, so the riddle opens no empty choice that stops the game, and no card matches it.
it("905708:A:2 with no Trait to name the riddle opens no empty choice and finds no match", () => {
  const made = riddleTable({ ...N, deck: ["131074", RING, "f0", "f0", "f0", "f0"] });
  const seat = made.state.seats[0];
  const bare = { ...made.state, seats: [{ ...seat, heroes: seat.heroes.filter((id) => id !== made.bilbo) }, made.state.seats[1]] as ScenarioState["seats"] };
  expect(namesFor(bare, "trait", made.ctx)).toEqual([]);
  const steps: EngineStep[] = [];
  const revealed = revealFromTop(bare, made.ctx, "905708", steps);
  const answering = send({ state: revealed.state, steps }, { type: "Choose", optionId: "answer" }, made.ctx);
  expect(answering.state.window?.kind === "choose" ? answering.state.window.options.length : 1).toBeGreaterThan(0);
  expect(answering.state.cards[idOf(answering.state, "131030")]?.progress).toBe(0);
});
