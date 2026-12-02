// Rules: rr.surge, rr.forced, rr.destroy, rr.cannot, rr.travel, rr.then, rr.reveal, rr.shadow-effects, rr.effects, faq.reveal-and-add, hob.sack-deck, hob.sack-x (data/rules/entries.json); docs/scenarios/the-hobbit/we-must-away-ere-break-of-day.md (We Must Away, Ere Break of Day Nightmare).
import { expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { announce, answer, attack, cardSpecs, count, damageOn, deckCount, flag, resolve, reveal, threat, zone, type Act, type Row } from "../../../../test/harness/card-spec.ts";
import { play } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, opened, run, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { placeDamage } from "../../../rules/core/keywords.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import { settle } from "../../../rules/engine/machine.ts";

// Card specs for the Nightmare deck of We Must Away, Ere Break of Day: one row for each record whose behaviour needs a game moment. What a row cannot say (a replacement, a stop partway through a progress, a negative) is a lineSpec below,
// each titled with the line id it covers; `cardSpecs` and `lineSpec` both run again without the line's records and fail a check that still passes.
const ID = "we-must-away-ere-break-of-day";
const SETUP = "905501";
const KEY = "131043";
const PURSE = "131042";
const SACK = "131045";
const WILLIAM = "131032";
const BERT = "131033";
const STAGE_1 = "131023";
const STAGE_2 = "131024";
const N = { nightmare: SETUP } as const;

const ROWS: readonly Row[] = [
  { line: "905501:A:2", name: "the revealed Troll Key gains surge: the next encounter card is revealed", layout: { ...N, deck: [KEY, "f0", "f0"] }, act: reveal(KEY), expect: [zone("f0", "staging"), deckCount(1)] },
  { line: "905501:A:2", name: "the revealed Troll Purse gains surge", layout: { ...N, deck: [PURSE, "f0", "f0"] }, act: reveal(PURSE), expect: [zone("f0", "staging")] },
  { line: "905501:A:2", name: "the Troll Key that A Murder of Crows reveals from the discard pile gains surge in the same reveal", layout: { ...N, discard: [KEY], deck: ["f0", "f0"] }, act: resolve("905502", "whenRevealed"), expect: [zone("f0", "staging"), deckCount(1)] },
  { line: "905502:A:1", name: "When Revealed: a card of the encounter discard pile is revealed and joins the staging area", layout: { ...N, discard: ["f3"] }, act: resolve("905502", "whenRevealed"), expect: [zone("f3", "staging")] },
  { line: "905503:A:1", name: "Forced: the top card of the discard pile goes to the bottom of the deck and each player's threat rises by its Threat (the refresh phase's own 1 comes first)", layout: { ...N, phase: "Refresh", staging: ["905503"], seats: 2, threat: [28, 30], discard: ["f0", WILLIAM], deck: ["f3"] }, act: announce("beginningOfPhase", undefined, { phase: "Refresh" }), expect: [zone(WILLIAM, "encounterDeck"), threat(32, 0), threat(34, 1)] },
  { line: "905503:A:1", name: "a card with no printed Threat raises it by 0", layout: { ...N, phase: "Refresh", staging: ["905503"], threat: [28, 28], discard: [WILLIAM, "treachery"] }, act: announce("beginningOfPhase", undefined, { phase: "Refresh" }), expect: [zone("treachery", "encounterDeck"), zone(WILLIAM, "encounterDiscard"), threat(29, 0)] },
  { line: "905504:A:1", name: "Forced: after progress is placed on it each player discards an ally he controls", layout: { ...N, seats: 2, staging: ["905504"], play: ["ally", { code: "ally", seat: 1 }] }, act: announce("progressPlacedOnSelf", "905504"), expect: [count("ally", "discard", 2)] },
  { line: "905504:A:2", name: "Shadow: the attacking enemy gets +2 Attack (A Murder of Crows 4 to 6)", layout: { ...N, engaged: ["905502"] }, act: attack("905502", { shadow: "905504", undefended: true }), expect: [damageOn("dh1", 6)] },
  { line: "905504:A:2", name: "+3 Attack instead when the attacking enemy is a Troll (Bert 5 to 8)", layout: { ...N, engaged: [BERT] }, act: attack(BERT, { shadow: "905504", undefended: true }), expect: [damageOn("dh1", 8)] },
  { line: "905505:A:1", name: "no progress can be placed on Comfortable Light", layout: { ...N, active: "905505" }, act: [], expect: [flag("905505", "noProgressPlaced")] },
  { line: "905505:A:2", name: "Travel: Sack 1 draws a Sack card", layout: { ...N, sagaHero: { resources: 1 }, staging: ["905505"], phase: "Travel", piles: { sackDeck: [SACK] } }, act: [{ act: "travel", code: "905505" }, answer("dh1")], expect: [count(SACK, "attached", 1)] },
  { line: "905505:A:3", name: "Forced: after it becomes the active location it is discarded", layout: { ...N, active: "905505" }, act: announce("becameActive", "905505"), expect: [zone("905505", "encounterDiscard")] },
  { line: "905506:A:1", name: "When Revealed: at stage 1 the players leave it for stage 2 at once, with no Troll engaged", layout: { ...N, stage: STAGE_1, side: "B", staging: [WILLIAM] }, act: resolve("905506", "whenRevealed"), expect: [zone(STAGE_1, "setAside")] },
  { line: "905506:A:2", name: "Shadow: a Troll attacker returns to the staging area after the attack", layout: { ...N, engaged: [WILLIAM] }, act: attack(WILLIAM, { shadow: "905506", undefended: true }), expect: [zone(WILLIAM, "staging")] },
  { line: "905507:A:2", name: "When Revealed: the discard pile is shuffled into the deck without this card and 1 more card is revealed", layout: { ...N, discard: ["f0", "f3"], deck: ["f0"] }, act: reveal("905507"), expect: [count("f3", "encounterDiscard", 0), count("905507", "encounterDiscard", 1)] },
  { line: "905508:A:1", name: "When Revealed: the first player's chosen character with a Sack card is destroyed and its Sack goes on top of the Sack deck and is drawn", layout: { ...N, sagaHero: { resources: 0 }, attached: [{ code: SACK, to: "dh1", encounter: true }], piles: { sackDeck: ["131046"] } }, act: [resolve("905508", "whenRevealed")], expect: [zone("dh1", "discard"), count(SACK, "attached", 1)] },
];

cardSpecs(ID, ROWS);

const at = (effects: readonly Effect[], line: string, layout: Layout, act: readonly Act[]): ScenarioState => play(ID, { line, layout, act, expect: [] }, effects, true).run.state;

// 905502:A:2 "Forced: If A Murder of Crows would be destroyed, shuffle it back into the encounter deck instead." A replacement: the Crows are never destroyed, so no "after an enemy is destroyed" effect hears it and it is not in the discard pile.
lineSpec("905502:A:2", "the Crows whose damage reaches their hit points shuffle back into the encounter deck, with no damage, and are never destroyed", (effects) => {
  const made = tableFromLayout(ID, { ...N, staging: ["905502"], deck: ["f0", "f0"] }, { effects });
  const crows = idOf(made.state, "905502");
  const hit = settle(placeDamage(made.state, crows, 3, made.ctx.cards, [], "framework", ruleCause("rr.damage")), made.ctx, []);
  expect(hit.cards[crows]).toMatchObject({ zone: "encounterDeck", damage: 0 });
  expect(hit.encounterDeck).toHaveLength(3);
  expect((hit.pendingEvents ?? []).map((event) => event.trigger)).not.toContain("enemyDestroyed");
});

// 905507:A:1 "Forced: When this card is discarded from the top of the encounter deck as a result of a quest stage 2B's effect, immediately stop making progress..." The deck's top cards come off one at a time; the one that is Night Wanes Slow ends the discards.
// The first card of the deck is revealed in the staging step, so the discards start at the second.
lineSpec("905507:A:1", "Night Wanes Slow among the cards discarded by stage 2B's progress ends the discards: the cards below it stay in the deck", (effects) => {
  const state = at(effects, "905507:A:1", { ...N, stage: STAGE_2, side: "B", phase: "Quest", noteEncounterDiscards: true, deck: ["f0", "f0", "905507", "f0", "f0", "f0", "f0", "f0"] }, [{ act: "quest", outcome: "success" }]);
  expect(state.encounterDiscard.map((id) => state.cards[id]?.code)).toEqual(["f0", "905507"]);
  expect(state.encounterDeck).toHaveLength(5);
});

it("905507:A:1 only a discard that stage 2B's progress makes is heard: Night Wanes Slow discarded from the deck by another card stops nothing", () => {
  const made = tableFromLayout(ID, { ...N, stage: STAGE_2, side: "B", phase: "Quest", noteEncounterDiscards: true, deck: ["905507", "f0"] });
  const done = run(made, opened(made).state, { verb: "MoveEncounterCard", card: "deckTop", to: "discard" });
  expect(done.cards[idOf(done, "905507")]?.zone).toBe("encounterDiscard");
  expect(done.modifiers.some((modifier) => modifier.stat === "noQuestProgress")).toBe(false);
});

it("905507:A:1 the progress stage 2B turns into discards is not stopped by a card that is not Night Wanes Slow", () => {
  const state = at(EFFECTS, "905507:A:1", { ...N, stage: STAGE_2, side: "B", phase: "Quest", noteEncounterDiscards: true, deck: ["f0", "f0", "f0", "f0", "f0", "f0", "f0", "f0"] }, [{ act: "quest", outcome: "success" }]);
  expect(state.encounterDeck).toHaveLength(3);
});

it("905502:A:1 with no card in the encounter discard pile nothing is revealed", () => {
  const state = at(EFFECTS, "905502:A:1", { ...N, deck: ["f0"] }, [resolve("905502", "whenRevealed")]);
  expect(state.encounterDeck).toHaveLength(1);
  expect(Object.values(state.cards).filter((card) => card.zone === "staging").map((card) => card.code)).toEqual(["905502"]);
});

it("905503:A:1 with no card in the encounter discard pile the threat of the players is not raised again", () => {
  const state = at(EFFECTS, "905503:A:1", { ...N, phase: "Refresh", staging: ["905503"], threat: [28, 28], deck: ["f3"] }, [announce("beginningOfPhase", undefined, { phase: "Refresh" })]);
  expect(state.seats[0]?.threat).toBe(29);
  expect(state.encounterDeck).toHaveLength(1);
});

it("905504:A:1 an ally with a Sack card attached is not offered for the discard", () => {
  const state = at(EFFECTS, "905504:A:1", { ...N, staging: ["905504"], play: ["ally"], attached: [{ code: SACK, to: "ally", encounter: true }] }, [announce("progressPlacedOnSelf", "905504")]);
  expect(state.cards[idOf(state, "ally")]?.zone).toBe("play");
});

it("905506:A:2 an attacker that is not a Troll stays engaged after the attack", () => {
  const state = at(EFFECTS, "905506:A:2", { ...N, engaged: ["f3"] }, [attack("f3", { shadow: "905506", undefended: true })]);
  expect(state.cards[idOf(state, "f3")]?.zone).toBe("engaged");
});

it("905508:A:1 with no character carrying a Sack card nothing is destroyed and no Sack card moves", () => {
  const state = at(EFFECTS, "905508:A:1", { ...N, play: ["ally"], piles: { sackDeck: [SACK] } }, [resolve("905508", "whenRevealed")]);
  expect(state.cards[idOf(state, "ally")]?.zone).toBe("play");
  expect(state.cards[idOf(state, SACK)]?.zone).toBe("sackDeck");
});

// 905502:A:2 also with a Crow that took lethal damage from a Troll's rival effect: the replacement only holds for A Murder of Crows.
it("905502:A:2 another enemy whose damage reaches its hit points is destroyed as before", () => {
  const made = tableFromLayout(ID, { ...N, staging: ["f3", "905502"] });
  const other = idOf(made.state, "f3");
  const hit = settle(placeDamage(made.state, other, 99, made.ctx.cards, [], "framework", ruleCause("rr.damage")), made.ctx, []);
  expect(hit.cards[other]?.zone).not.toBe("encounterDeck");
});
