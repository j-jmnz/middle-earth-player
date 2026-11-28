// Rules: rr.forced, rr.shadow-effects, rr.reveal, rr.engaged, rr.travel, rr.damage, rr.cannot, rr.search, rr.running-out-of-cards, rr.player-elimination, rr.attacks-outside-the-combat-phase, rr.active-location, rr.quest-advancement (data/rules/entries.json).
// What a spec row cannot show about Under the Ash Mountains (vengeance-of-mordor part 7): the cards a deck discards or holds, the clock of the decks, an attack that goes on, the staging area's Threat, a cap over a round. Each title starts with its line id.
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; a table opens on the quest phase on stage 1 (22106).
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { flagged } from "../../../rules/core/state.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { placeQuestProgress } from "../../../rules/quest/quest.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { idOf, resolveRecords, send, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";

import { ID, S1, S2, TUNNELS, HAUNT, DARKNESS, PATROL, table, settled, deckOfCosts, discardCodes, fromDeck, toDiscard } from "../../../../test/scenarios/under-the-ash-mountains/lines-kit.ts";

describe("Passage into Mordor (22106:A:1): the Setup", () => {
  const setup = (effects: typeof EFFECTS, layout: Layout) => {
    const made = table({ phase: "Planning", ...layout }, effects);
    return { made, state: resolveRecords(made.state, made.ctx, S1, "setup", idOf(made.state, S1)).state };
  };
  const cardsOf = (count: number, seat: number) => Array.from({ length: count }, () => ({ code: "c1", seat }));
  lineSpec("22106:A:1", "Setup: a deck of more than 40 cards is discarded from the top down to 40, a smaller deck is left", (effects) => {
    const { state } = setup(effects, { seats: 2, deckOf: [...cardsOf(45, 0), ...cardsOf(30, 1)], deck: ["f0", TUNNELS] });
    expect([state.seats[0]?.deck.length, state.seats[0]?.discard.length]).toEqual([40, 5]);
    expect([state.seats[1]?.deck.length, state.seats[1]?.discard.length]).toEqual([30, 0]);
  });
  lineSpec("22106:A:1", "each player but the first adds 1 location to the staging area, the first player none", (effects) => {
    const { state } = setup(effects, { seats: 2, deckOf: cardsOf(5, 0), deck: ["place", "place", TUNNELS] });
    expect(state.staging.filter((id) => state.cards[id]?.code === "place").length).toBe(1);
    const alone = setup(effects, { seats: 1, deckOf: cardsOf(5, 0), deck: ["place", "place", TUNNELS] });
    expect(alone.state.staging.filter((id) => alone.state.cards[id]?.code === "place").length).toBe(0);
    const second = setup(effects, { seats: 2, firstPlayer: 1, deckOf: cardsOf(5, 0), deck: ["place", TUNNELS] });
    expect(second.state.staging.filter((id) => second.state.cards[id]?.code === "place").length).toBe(1);
  });
  lineSpec("22106:A:1", "cards are discarded from the encounter deck until a side quest is, that side quest is revealed to the staging area and the discard pile is shuffled back", (effects) => {
    const { state } = setup(effects, { deckOf: cardsOf(5, 0), deck: ["f3", "treachery", "f0", TUNNELS, "f3"] });
    expect(where(state, TUNNELS)).toBe("staging");
    expect(state.encounterDiscard).toEqual([]);
    expect(state.encounterDeck.map((id) => state.cards[id]?.code).sort()).toEqual(["f0", "f3", "f3", "treachery"]);
  });
  it("22106:A:1 the Patrol is placed by the scenario's staging pile, once, and the Setup adds none", () => {
    const { state } = setup(EFFECTS, { deckOf: cardsOf(5, 0), deck: ["f3", PATROL, TUNNELS] });
    // The Patrol in the encounter deck stays in the deck (or its discard pile): the Setup never searches for one.
    expect(state.staging.some((id) => state.cards[id]?.code === PATROL)).toBe(false);
    const record = EFFECTS.find((effect) => effect.id === "22106:setup:1");
    expect(JSON.stringify(record?.instructions)).not.toContain(PATROL);
    // The data places one Patrol in the staging pile; the second lies in the encounter deck.
    const placed = JSON.stringify(tableFromLayout(ID, { seats: 1, stage: S1 }).definition.setup);
    expect(placed.split(`"${PATROL}"`).length - 1).toBeGreaterThanOrEqual(1);
  });
});

describe("The stages (22106:B:1, 22106:B:2, 22107:A:1, 22107:B:1, 22107:B:2, 22107:B:3)", () => {
  const flag = (stage: string, effects: typeof EFFECTS): void => {
    const made = table({ stage }, effects);
    expect(flagged(settled(made, made.state), "table", "noEventShuffle")).toBe(true);
  };
  const seat1 = (cards: { code: string; seat: number }[]) => cards.map((card) => ({ ...card, seat: 1 }));
  const clock = (stage: string, effects: typeof EFFECTS): void => {
    const made = table({ stage, seats: 2, staging: [TUNNELS], deckOf: [...deckOfCosts(1, 1, 1, 1, 1, 1), ...seat1(deckOfCosts(1, 1, 1, 1, 1, 1))] }, effects);
    const done = resolveRecords(made.state, made.ctx, stage, "forced", idOf(made.state, stage)).state;
    // The main quest and a side quest: X is 3 for both players; nobody is eliminated with cards left.
    expect([fromDeck(discardCodes(done, 0)).length, fromDeck(discardCodes(done, 1)).length]).toEqual([3, 3]);
    expect([done.seats[0]?.eliminated, done.seats[1]?.eliminated].map(Boolean)).toEqual([false, false]);
  };
  const eliminated = (stage: string, effects: typeof EFFECTS): void => {
    const made = table({ stage, seats: 2, deckOf: [...deckOfCosts(1, 1), ...seat1(deckOfCosts(1, 1, 1, 1, 1))] }, effects);
    const done = resolveRecords(made.state, made.ctx, stage, "forced", idOf(made.state, stage)).state;
    expect([Boolean(done.seats[0]?.eliminated), Boolean(done.seats[1]?.eliminated)]).toEqual([true, false]);
    expect(done.lost).toBeFalsy();
    expect(fromDeck(discardCodes(done, 1)).length).toBe(2);
  };
  const lastOut = (stage: string, effects: typeof EFFECTS): void => {
    const made = table({ stage, deckOf: deckOfCosts(1, 1) }, effects);
    expect(resolveRecords(made.state, made.ctx, stage, "forced", idOf(made.state, stage)).state.lost).toBe(true);
  };
  lineSpec("22106:B:1", "events cannot shuffle a discard pile into a deck while stage 1 is in play", (effects) => flag(S1, effects));
  lineSpec("22107:B:1", "events cannot shuffle a discard pile into a deck while stage 2 is in play", (effects) => flag(S2, effects));
  lineSpec("22106:B:2", "at the end of the round each player discards X cards from the top of his deck: X is 1 more than the quest cards", (effects) => clock(S1, effects));
  lineSpec("22107:B:2", "at the end of the round each player discards X cards from the top of his deck: X is 1 more than the quest cards", (effects) => clock(S2, effects));
  lineSpec("22106:B:2", "a player with no card left in his deck after the discard is eliminated, the other player is not", (effects) => eliminated(S1, effects));
  lineSpec("22107:B:2", "a player with no card left in his deck after the discard is eliminated, the other player is not", (effects) => eliminated(S2, effects));
  lineSpec("22106:B:2", "the last player to run out of cards loses the game", (effects) => lastOut(S1, effects));
  lineSpec("22107:B:2", "the last player to run out of cards loses the game", (effects) => lastOut(S2, effects));
  lineSpec("22107:A:1", "When Revealed: an encounter side quest from the deck is revealed, the discard pile is shuffled back and as many enemies as players are added to the staging area", (effects) => {
    const made = table({ stage: S2, side: "A", seats: 2, deck: [HAUNT], discard: ["f3", "f3"] }, effects);
    const done = resolveRecords(made.state, made.ctx, S2, "whenRevealed", idOf(made.state, S2)).state;
    expect(where(done, HAUNT)).toBe("staging");
    // Both enemies lay in the discard pile: they were shuffled into the deck, and the deck was discarded until 2 enemies (one for each player) came.
    expect(done.staging.filter((id) => done.cards[id]?.code === "f3").length).toBe(2);
  });
  lineSpec("22107:A:1", "with side quests in the deck and the discard pile the first player picks one of them", (effects) => {
    const made = table({ stage: S2, side: "A", deck: ["f3", HAUNT, "f0"], discard: [DARKNESS] }, effects);
    const run = resolveRecords(made.state, made.ctx, S2, "whenRevealed", idOf(made.state, S2), (state) => (state.window?.kind === "choose" ? (state.window.options.find((option) => state.cards[option]?.code === DARKNESS) ?? "") : ""));
    expect(where(run.state, DARKNESS)).toBe("staging");
    expect(where(run.state, HAUNT)).not.toBe("staging");
  });
  // The engine wins the game on the last stage whatever its record says: a plain test beside the record.
  it("22107:B:3 defeating the stage wins the game: 25 progress on it", () => {
    const made = table({ stage: S2 });
    const state = settled(made, made.state);
    const short = settle({ ...placeQuestProgress(state, 24, made.ctx.cards, [], () => true), window: null, mode: "stopped" }, made.ctx, []);
    expect(short.stageCleared).toBeFalsy();
    const won = settle({ ...placeQuestProgress(state, 25, made.ctx.cards, [], () => true), window: null, mode: "stopped" }, made.ctx, []);
    expect(won.stageCleared).toBe(true);
    expect(won.lost).toBeFalsy();
  });
});

describe("noEventShuffle (22106:B:1, 22107:B:1): Will of the West", () => {
  const WILL = "01049";
  const will = (stage: string, discarded: number, effects: typeof EFFECTS = EFFECTS) => {
    const made = tableFromLayout(ID, { seats: 1, stage, phase: "Planning", heroResources: 4, hand: [WILL], deckOf: deckOfCosts(1, 1, 1, 1) }, { extra: [WILL], effects });
    // The stand-in hero is a Spirit hero here: Will of the West is a Spirit event.
    (made.ctx.cards as Map<string, NonNullable<ReturnType<typeof made.cards.get>>>).set("dh1", { ...made.ctx.cards.get("dh1")!, sphere: "spirit" });
    const state = toDiscard(...Array.from({ length: discarded }, () => "c1"))(made.state);
    const cardId = idOf(state, WILL);
    let run = send({ state: { ...syncConstants(state, made.ctx), activeSeat: 0 }, steps: [] }, { type: "PlayCard", cardId, payments: [{ heroId: made.hero, amount: 1 }] }, made.ctx);
    for (let guard = 0; guard < 6 && run.state.window?.kind === "choose"; guard += 1) run = send(run, { type: "Choose", optionId: run.state.window.options[0] ?? "" }, made.ctx);
    return settle({ ...run.state, window: null, mode: "stopped" }, made.ctx, []);
  };
  const stays = (done: ScenarioState): number => done.seats[0]?.discard.filter((id) => done.cards[id]?.code === "c1").length ?? 0;
  lineSpec("22106:B:1", "with stage 1 in play Will of the West (01049) leaves the discard pile where it is", (effects) => {
    expect(stays(will(S1, 2, effects))).toBe(2);
  });
  lineSpec("22107:B:1", "with stage 2 in play Will of the West (01049) leaves the discard pile where it is", (effects) => {
    expect(stays(will(S2, 2, effects))).toBe(2);
  });
});
