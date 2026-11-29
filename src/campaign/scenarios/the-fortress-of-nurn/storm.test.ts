// Rules: rr.setup, rr.reveal, rr.forced, rr.then, rr.damage, rr.cannot (data/rules/entries.json); vom.storm-the-castle
// The printed lines of the four Storm the Castle side quests of The Fortress of Nurn (22161 to 22164), each tested from the line on a table of the scenario: what lies under one is out of play, the flip when it becomes the current quest, the B side's
// When Revealed and the shuffle back into the decks when it is defeated (docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md, Readings). `lineSpec` runs each check again without the line's records and fails a check that still passes (test/harness/line-spec.ts).
import { expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { heldLeast, updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { cardsUnder } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { defeatSideQuest } from "../../../rules/families/sidequests/quest.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { finish, idOf, opened, run, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";

const tableOf = (effects: readonly Effect[]) => (layout: Layout = {}) => tableFromLayout("the-fortress-of-nurn", { seats: 1, phase: "Quest", ...layout }, { effects });
const underOf = (state: ScenarioState, code: string) => cardsUnder(state, idOf(state, code));
const damageOn = (state: ScenarioState) => Object.values(state.cards).filter((card) => card.zone === "heroes").reduce((sum, card) => sum + card.damage, 0);
const defeated = (made: { state: ScenarioState; ctx: ReturnType<ReturnType<typeof tableOf>>["ctx"] }, code: string): ScenarioState => {
  const state = syncConstants({ ...made.state, window: null, mode: "stopped" }, made.ctx);
  return settle(defeatSideQuest(state, idOf(state, code), made.ctx, []), made.ctx, []);
};

// 22161 to 22164 Storm the Castle. A:1 is a record with no step: a card under another is out of play whatever the record says. The Dungeons of Dol Rhugar holds the cap of 4 progress a round (22158:A:2) with no zone in its condition, so the cap shows
// whether the card is in play: it holds in the staging area and holds nothing under the quest.
const capWith = (effects: readonly Effect[], storm: string, under: boolean) => {
  const made = tableOf(effects)(under ? { staging: [storm], under: [{ code: "22158", to: storm, up: true }] } : { staging: [storm, "22158"] });
  const state = syncConstants(made.state, made.ctx);
  return { under: where(state, "22158") === "under", cap: heldLeast(state, "table", "questProgressCap") };
};
const NOT_IN_PLAY = "the faceup encounter card underneath this quest is not in play: its Constant effect holds nothing";
const holdsNothing = (storm: string) => {
  expect(capWith(EFFECTS, storm, true)).toEqual({ under: true, cap: 0 });
  expect(capWith(EFFECTS, storm, false)).toEqual({ under: false, cap: 4 });
};
const STORM_ROWS = [{ line: "22161:A:1", storm: "22161" }, { line: "22162:A:1", storm: "22162" }, { line: "22163:A:1", storm: "22163" }, { line: "22164:A:1", storm: "22164" }];
it.each(STORM_ROWS)("$line " + NOT_IN_PLAY, ({ storm }) => holdsNothing(storm));

// The quest becomes the current quest: the faceup card under it is revealed, then it flips and its B side resolves.
const current = (effects: readonly Effect[], code: string, layout: Layout = {}) => {
  const made = tableOf(effects)({ staging: [code], under: [{ code: "21068", to: code, up: true }, { code: "ally", to: code, owner: 0 }], ...layout });
  const quest = idOf(made.state, code);
  const steps: EngineStep[] = [];
  const done = finish({ state: run(made, opened(made).state, { verb: "MakeCurrentQuest", card: quest }, { steps }), steps }, made.ctx);
  return { made, quest, state: done.state, steps: done.steps };
};
const becomesCurrent = (effects: readonly Effect[], code: string, kept = [0]) => {
  const { state, quest } = current(effects, code);
  expect(where(state, "21068")).toBe("staging");
  expect(state.cards[quest]?.face).toBe("B");
  expect(state.cards[quest]?.zone).toBe("staging");
  expect(underOf(state, code).map((id) => state.cards[id]?.owner)).toEqual(kept);
};
lineSpec("22161:A:2", "when it becomes the current quest the faceup card under it is revealed, then it flips and stays the current quest until the end of the phase", (effects) => {
  becomesCurrent(effects, "22161");
  const { quest, state } = current(effects, "22161");
  expect(state.modifiers.some((modifier) => modifier.stat === "currentQuest" && modifier.sourceId === quest && modifier.until === "endOfPhase")).toBe(true);
});
lineSpec("22161:A:2", "the reveal of the faceup card names the Castle's own line as its cause, not the staging rule", (effects) => {
  const { state, steps } = current(effects, "22161");
  const revealed = steps.find((step) => step.kind === "reveal" && state.cards[step.cardId]?.code === "21068");
  expect(revealed).toMatchObject({ kind: "reveal", cause: { line: "22161:A:2" } });
});
lineSpec("22162:A:2", "when it becomes the current quest the faceup card under it is revealed, then it flips", (effects) => becomesCurrent(effects, "22162"));
lineSpec("22163:A:2", "when it becomes the current quest the faceup card under it is revealed, then it flips", (effects) => becomesCurrent(effects, "22163", []));
lineSpec("22164:A:2", "when it becomes the current quest the faceup card under it is revealed, then it flips", (effects) => becomesCurrent(effects, "22164"));

lineSpec("22161:B:1", "discards from the top of the encounter deck until one enemy per player is discarded and adds that enemy to the staging area, stopping with the deck empty", (effects) => {
  const { state } = current(effects, "22161", { deck: ["22153", "22154", "22151", "22152"] });
  expect(where(state, "22151")).toBe("staging");
  expect(where(state, "22153")).toBe("encounterDiscard");
  expect(where(state, "22152")).toBe("encounterDeck");
  const empty = current(effects, "22161", { deck: ["22153"], discard: ["22151"] }).state;
  expect(empty.encounterDeck.length).toBe(0);
  expect(where(empty, "22151")).toBe("encounterDiscard");
  expect(where(empty, "22153")).toBe("encounterDiscard");
});
lineSpec("22162:B:1", "deals 1 damage to each character in play", (effects) => {
  const { state } = current(effects, "22162", { play: [{ code: "ally", seat: 0 }] });
  expect(damageOn(state)).toBe(2);
  expect(Object.values(state.cards).filter((card) => card.code === "ally" && card.zone === "play").every((card) => card.damage === 1)).toBe(true);
});
const flipped163 = (effects: readonly Effect[], layout: Layout) => {
  const made = tableOf(effects)({ staging: ["22163"], ...layout });
  const quest = idOf(made.state, "22163");
  return finish({ state: run(made, opened(made).state, { verb: "MakeCurrentQuest", card: quest }), steps: [] }, made.ctx).state;
};
lineSpec("22163:B:1", "randomly discards 4 of the player's cards under it, then each card he controls or holds with the title of one of them", (effects) => {
  const state = flipped163(effects, {
    under: [{ code: "21068", to: "22163", up: true }, ...Array.from({ length: 6 }, (_, at) => ({ code: at < 5 ? "ally" : "event", to: "22163", owner: 0 }))],
    hand: [{ code: "ally", seat: 0 }, { code: "event", seat: 0 }],
  });
  expect(underOf(state, "22163").filter((id) => state.cards[id]?.owner === 0).length).toBe(2);
  expect(state.seats[0]?.hand.filter((id) => state.cards[id]?.code === "ally").length).toBe(0);
});
lineSpec("22163:B:1", "the title match reads the cards just discarded from under the quest, not cards from the deck", (effects) => {
  const state = flipped163(effects, {
    under: [{ code: "21068", to: "22163", up: true }, ...Array.from({ length: 4 }, () => ({ code: "ally", to: "22163", owner: 0 }))],
    hand: [{ code: "event", seat: 0 }, { code: "ally", seat: 0 }],
    deckOf: [{ code: "event", seat: 0 }],
  });
  expect(state.seats[0]?.hand.map((id) => state.cards[id]?.code)).toEqual(["event"]);
});
lineSpec("22164:B:1", "discards from the top of the encounter deck until one location per player is discarded and adds it to the staging area", (effects) => {
  const { state } = current(effects, "22164", { deck: ["22151", "22153", "22154"] });
  expect(where(state, "22153")).toBe("staging");
  expect(where(state, "22151")).toBe("encounterDiscard");
});

// B:2 when a Storm the Castle is defeated each player shuffles his cards under it into his deck, then draws 1 card (a player with none of his under it draws nothing, rr.then).
const stormDefeated = (effects: readonly Effect[], code: string, owned: readonly number[]) => {
  const made = tableOf(effects)({
    seats: 2,
    staging: [code],
    under: [{ code: "21068", to: code, up: true }, ...owned.map((owner) => ({ code: owner === 0 ? "event" : "ally", to: code, owner }))],
    deckOf: [{ code: "filler", seat: 0 }, { code: "filler", seat: 1 }],
  });
  return defeated({ ...made, state: updateCard(made.state, idOf(made.state, code), { face: "B" }) }, code);
};
const shuffledBack = (effects: readonly Effect[], code: string) => {
  const state = stormDefeated(effects, code, [0, 1, 1]);
  expect(state.seats.map((seat) => seat.hand.length)).toEqual([1, 1]);
  expect(state.seats.map((seat) => seat.deck.length)).toEqual([1, 2]);
  expect(where(state, "21068")).toBe("under");
  expect(state.victory.includes(idOf(state, code))).toBe(true);
};
lineSpec("22161:B:2", "each player shuffles his cards under it into his deck, leaves the Power of Mordor card and draws 1 card", (effects) => shuffledBack(effects, "22161"));
lineSpec("22162:B:2", "each player shuffles his cards under it into his deck, leaves the Power of Mordor card and draws 1 card", (effects) => shuffledBack(effects, "22162"));
lineSpec("22163:B:2", "each player shuffles his cards under it into his deck, leaves the Power of Mordor card and draws 1 card", (effects) => shuffledBack(effects, "22163"));
lineSpec("22164:B:2", "each player shuffles his cards under it into his deck, leaves the Power of Mordor card and draws 1 card", (effects) => shuffledBack(effects, "22164"));
lineSpec("22164:B:2", "a player with no card of his under it draws nothing (rr.then)", (effects) => {
  expect(stormDefeated(effects, "22164", [1]).seats.map((seat) => seat.hand.length)).toEqual([0, 1]);
});
