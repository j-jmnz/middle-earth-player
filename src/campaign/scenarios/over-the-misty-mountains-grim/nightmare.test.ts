// Rules: rr.victory, rr.search, rr.unique-cards, rr.modifiers, rr.cannot, rr.active-location, rr.forced, rr.action, rr.cost, rr.explored, rr.damage, rr.travel, rr.shadow-effects, faq.victory-display, faq.two-active-locations (data/rules/entries.json). The Nightmare deck of Over the Misty Mountains Grim replaces The Great Goblin (131063) of the second deck by Nightmare The Great Goblin (905605): the records
// of the base scenario that name 131063 read the dealt card of the same title (twinCode, rules/families/nightmare/guards.ts; docs/scenarios/nightmare.md, Nightmare). A row whose behaviour a check without the line's records could not tell apart is an `it` test below, its title starting with the line id.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { announce, answer, attack, cardSpecs, count, damageOn, flag, handCount, resolve, stat, threat, travel, zone, type Act, type Row } from "../../../../test/harness/card-spec.ts";
import { play, playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { finish, idOf, legalIntents, opened, resolveRecords, run, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { moveCard } from "../../../rules/core/zones.ts";
import type { PlayerIntent } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { restricted } from "../../../rules/interpret/restrictions.ts";

const SCENARIO = "over-the-misty-mountains-grim";
const SETUP = "905601";
const GREAT_GOBLIN = "905605";
const BILBO = "131001";
const AXEMAN = "131058";
const BOULDERS = "131072";
const N = { nightmare: SETUP } as const;
const REVEAL_3B: readonly string[] = ["131063", AXEMAN, AXEMAN, AXEMAN, AXEMAN, AXEMAN];

const ROWS: readonly Row[] = [
  { line: "131028:A:1", name: "on Nightmare the search finds Nightmare The Great Goblin and adds it to the staging area", layout: { ...N, stage: "131028", side: "A", deck: ["f0"], setAside: [GREAT_GOBLIN, "131062"] }, act: resolve("131028", "whenRevealed"), expect: [zone(GREAT_GOBLIN, "staging")] },
  { line: "905606:A:1", name: "Goblin Prowler's engagement cost is 30 less while Nightmare The Great Goblin is in the victory display", layout: { ...N, staging: ["905606"], victory: [GREAT_GOBLIN] }, act: [], expect: [stat("905606", "engagementCost", 15)] },
  { line: "905602:A:2", name: "Shadow: every Galloping Boulders in the encounter discard pile is shuffled into the encounter deck", layout: { ...N, discard: [BOULDERS, BOULDERS, "f0"], deck: ["f3"] }, act: attack("f3", { shadow: "905602", undefended: true }), expect: [count(BOULDERS, "encounterDeck", 2), count("f0", "encounterDiscard", 1)] },
  { line: "905603:A:2", name: "Forced: at the end of the round each player discards a random card from his hand while it is in play", layout: { ...N, seats: 2, staging: ["905603"], hand: ["f0", "f0"] }, act: announce("endOfRound"), expect: [handCount(1, 0), handCount(1, 1)] },
  { line: "905604:A:1", name: "When Revealed: the player discards 3 cards he chooses and takes damage for their printed costs", layout: { ...N, hand: ["c1", "c2", "c3", "c3"] }, act: [resolve("905604", "whenRevealed"), answer("c1"), answer("c2")], expect: [handCount(1), damageOn("dh1", 6)] },
  { line: "905604:A:1", name: "with fewer than 3 cards he discards all he holds", layout: { ...N, hand: ["c2"] }, act: resolve("905604", "whenRevealed"), expect: [handCount(0), damageOn("dh1", 2)] },
  { line: "905605:A:1", name: "while it is in play no progress can be placed on the current quest", layout: { ...N, staging: [GREAT_GOBLIN] }, act: [], expect: [flag("table", "noQuestProgress")] },
  { line: "905605:A:2", name: "Forced: when it attacks, a Goblin enemy discarded from the top of the deck is put into play engaged with the defending player", layout: { ...N, engaged: [GREAT_GOBLIN], deck: ["f0", AXEMAN, "f0", "f0"] }, act: attack(GREAT_GOBLIN, { undefended: true }), expect: [zone(AXEMAN, "engaged")] },
  { line: "905606:A:2", name: "Forced: after Goblin Prowler engages a player he chooses and discards a character he controls", layout: { ...N, staging: ["905606"] }, act: [announce("engaged", "905606", { seat: 0 }), answer("dh1")], expect: [zone("dh1", "discard"), zone("dh2", "heroes")] },
  { line: "905607:A:1", name: "When Revealed: the chosen location of the staging area becomes an active location beside the one there", layout: { ...N, staging: ["905607", "place", "131065"], active: "905602" }, act: [resolve("905607", "whenRevealed"), answer("place")], expect: [zone("place", "secondActiveLocation"), zone("905602", "activeLocation")] },
  { line: "905607:A:2", name: "Travel: each player's threat rises by the Cave locations in the staging area, itself included (the round's own refresh adds 1)", layout: { ...N, phase: "Travel", threat: [30, 30], staging: ["905607", "131065", "131066", "place"] }, act: travel("905607"), expect: [threat(34)] },
  { line: "905608:A:1", name: "When Revealed: damage equal to the Goblin enemies engaged and in the staging area is assigned among the player's characters", layout: { ...N, engaged: [AXEMAN], staging: [AXEMAN, "f3"] }, act: [resolve("905608", "whenRevealed"), answer("dh1")], expect: [damageOn("dh1", 2)] },
  { line: "905608:A:1", name: "with one Goblin in the staging area and none engaged the damage is 1", layout: { ...N, staging: [AXEMAN, "f3"] }, act: [resolve("905608", "whenRevealed"), answer("dh1")], expect: [damageOn("dh1", 1)] },
  { line: "905608:A:2", name: "Shadow: the attacking enemy cannot take damage until the end of the round", layout: { ...N }, act: attack("f3", { shadow: "905608", undefended: true }), expect: [flag("f3", "cannotTakeDamage")] },
];

cardSpecs(SCENARIO, ROWS);

describe("stage 3B of Over the Misty Mountains Grim on Nightmare", () => {
  it("131028:B:1: the stage cannot be defeated until Nightmare The Great Goblin lies in the victory display, and can then", () => {
    const without = tableFromLayout(SCENARIO, { ...N, stage: "131028", side: "B", staging: [GREAT_GOBLIN] });
    expect(restricted(without.state, without.ctx, "advance")).not.toEqual([]);
    const won = tableFromLayout(SCENARIO, { ...N, stage: "131028", side: "B", victory: [GREAT_GOBLIN] });
    expect(restricted(won.state, won.ctx, "advance")).toEqual([]);
  });
});

// The options of the choice 131028:B:2 opens for X: Bilbo may spend up to the cap of the players (905601:A:2, X the players in the game) and no more; any other ChooseX is not capped.
const optionsOfX = (effects: readonly Effect[], layout: Layout): readonly string[] => {
  const made = tableFromLayout(SCENARIO, { ...N, stage: "131028", setAside: REVEAL_3B, play: [{ code: BILBO, resources: 5 }], ...layout }, { effects });
  let offered: readonly string[] = [];
  resolveRecords(made.state, made.ctx, "131028", "whenRevealed", idOf(made.state, "131028"), (state) => {
    if (state.window?.kind !== "choose") return "";
    offered = offered.length > 0 ? offered : [...state.window.options];
    return state.window.options[0] ?? "";
  });
  return offered;
};
lineSpec("905601:A:2", "with 1 player Bilbo may spend at most 1 resource for stage 3B's reduction, with 2 players at most 2", (effects) => {
  expect(optionsOfX(effects, {})).toEqual(["x0", "x1"]);
  expect(optionsOfX(effects, { seats: 2 })).toEqual(["x0", "x1", "x2"]);
});

it("905601:A:2 the cap is no cap on another card's ChooseX: a ChooseX of 5 offers every number", () => {
  // The same reduction on a table whose current stage is another card: the card revealing X is not the current quest stage, so nothing caps it.
  expect(optionsOfX(EFFECTS, { stage: "131027" })).toEqual(["x0", "x1", "x2", "x3", "x4", "x5"]);
});

// 905602:A:1 "each player cannot commit more than 3 characters to the quest" while Narrow Ledge is the active location: every player has his own 3, and the card must be the active location.
const COMMIT: Layout = { ...N, phase: "Quest", seats: 2, play: ["ally", "ally", { code: "ally", seat: 1 }, { code: "ally", seat: 1 }, { code: "ally", seat: 1 }] };
const commitIds = (state: ScenarioState, seat: number): string[] => [...(state.seats[seat]?.heroes ?? []), ...(state.seats[seat]?.play ?? [])].filter((id) => state.cards[id]?.zone !== "discard");
const commitRefused = (effects: readonly Effect[], layout: Layout, seat: number, count: number): boolean => {
  const made = tableFromLayout(SCENARIO, layout, { effects });
  const state = { ...opened(made).state, activeSeat: seat };
  const cardIds = commitIds(state, seat).slice(0, count);
  return restrictedCommit(state, made, cardIds);
};
function restrictedCommit(state: ScenarioState, made: ReturnType<typeof tableFromLayout>, cardIds: readonly string[]): boolean {
  try {
    send({ state: { ...state, window: { kind: "pass" } as ScenarioState["window"], mode: "questCommit" }, steps: [] }, { type: "Commit", cardIds } as PlayerIntent, made.ctx);
    return false;
  } catch {
    return true;
  }
}
lineSpec("905602:A:1", "while Narrow Ledge is the active location a player cannot commit a 4th character, and each player has his own 3", (effects) => {
  const layout: Layout = { ...COMMIT, active: "905602" };
  expect(commitRefused(effects, layout, 0, 4)).toBe(true);
  expect(commitRefused(effects, layout, 1, 4)).toBe(true);
  expect(commitRefused(effects, layout, 0, 3)).toBe(false);
  expect(commitRefused(effects, layout, 1, 3)).toBe(false);
});
it("905602:A:1 in the staging area, not the active location, it limits nobody", () => {
  expect(commitRefused(tableFromLayout(SCENARIO, {}).ctx.effects, { ...COMMIT, staging: ["905602"] }, 0, 4)).toBe(false);
});

// The first player's Trigger of a card's Action, paid from Bilbo's pool: the state after it resolves.
function used(effects: readonly Effect[], line: string, layout: Layout, act: readonly Act[], code: string, amount: number): ScenarioState {
  const done = play(SCENARIO, { line, layout, act, expect: [] }, effects, true);
  const intent = legalIntents(done.run.state, done.table.ctx).find((offered) => offered.type === "Trigger" && offered.cardId === idOf(done.run.state, code));
  if (!intent) return done.run.state;
  const payments = amount > 0 ? [{ heroId: idOf(done.run.state, BILBO), amount }] : [];
  return finish(send(done.run, { ...intent, payments } as PlayerIntent, done.table.ctx), done.table.ctx).state;
}

// 905603:A:1 "Action: Exhaust Bilbo Baggins and spend 1 Baggins resource to place 5 progress tokens on Dim Valley." Any player may trigger it, in the staging area or as the active location.
lineSpec("905603:A:1", "Action: Bilbo exhausts, 1 Baggins resource is spent and 5 progress go on Dim Valley in the staging area", (effects) => {
  const state = used(effects, "905603:A:1", { ...N, sagaHero: { resources: 1 }, staging: ["905603"] }, [], "905603", 1);
  expect(state.cards[idOf(state, "905603")]?.progress).toBe(5);
  expect(state.cards[idOf(state, BILBO)]).toMatchObject({ exhausted: true, resources: 0 });
});

it("905603:A:1 Bilbo cannot pay with no resource left: the Action is not offered", () => {
  const state = used(EFFECTS, "905603:A:1", { ...N, sagaHero: { resources: 0 }, staging: ["905603"] }, [], "905603", 0);
  expect(state.cards[idOf(state, "905603")]?.progress).toBe(0);
});

it("905605:A:2 a top card that is no Goblin enemy stays in the encounter discard pile and nothing is put into play", () => {
  const state = playedLayout(SCENARIO, { ...N, engaged: [GREAT_GOBLIN], deck: ["f0", "f3", "f0"] }, attack(GREAT_GOBLIN, { undefended: true })).run.state;
  expect(state.cards[idOf(state, "f3")]?.zone).toBe("encounterDiscard");
  expect(state.seats[0]?.engaged.map((id) => state.cards[id]?.code)).toEqual([GREAT_GOBLIN]);
});

it("905605:A:2 with no card left in the encounter deck nothing is discarded and nothing is put into play", () => {
  const state = playedLayout(SCENARIO, { ...N, engaged: [GREAT_GOBLIN], deck: ["f0"] }, attack(GREAT_GOBLIN, { undefended: true })).run.state;
  expect(state.seats[0]?.engaged.map((id) => state.cards[id]?.code)).toEqual([GREAT_GOBLIN]);
});

// 905607:A:1 with two active locations already (faq.two-active-locations) the chosen location stays in the staging area and nothing is replaced (ruling: the card prints no replacement).
it("905607:A:1 with two active locations already the chosen location stays where it is and neither active location is replaced", () => {
  const made = tableFromLayout(SCENARIO, { ...N, staging: ["905607", "place", "131065"], active: "905602" });
  const twoActive = moveCard(made.state, idOf(made.state, "131065"), { zone: "secondActiveLocation" });
  const state = run(made, opened(made, twoActive).state, { verb: "Pick", pick: { type: "location", control: "any", stagingOnly: true, exceptNames: ["Dark Passages"] } }, { sourceId: idOf(twoActive, "905607") });
  const done = run(made, state, { verb: "AddActiveLocation" }, { sourceId: idOf(twoActive, "905607") });
  expect(done.cards[idOf(done, "place")]?.zone).toBe("staging");
  expect(done.cards[idOf(done, "905602")]?.zone).toBe("activeLocation");
  expect(done.cards[idOf(done, "131065")]?.zone).toBe("secondActiveLocation");
});
