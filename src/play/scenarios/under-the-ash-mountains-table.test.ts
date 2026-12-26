// Rules: docs/scenarios/vengeance-of-mordor/under-the-ash-mountains.md (Table); ledger lines 22106:B:2, 22107:B:2, 22092:A:3, 22099:A:2, 22101:A:1, 22095:A:2, 22098:A:2, 22104:A:3.
// What the table says of Under the Ash Mountains' pieces: the Discard dial and the seat marks of the deck clock, the Tunnels dial, the Patrol's Cap dial, the Deeps count, and the owner named on each choice.
import { describe, expect, it } from "vitest";

import { legalIntents } from "../../rules/engine/reduce.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { sheetFor } from "../choice/sheets.ts";
import type { SheetNames } from "../choice/sheet-types.ts";
import { updateCard } from "../../rules/core/state.ts";
import { spawn } from "../../rules/core/zones.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { logLines, type LogNames } from "../store/log/log.ts";
import { momentOf } from "../store/outcome.ts";
import { UNATTRIBUTED } from "../../rules/core/cause.ts";
import { idOf, send, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { screens } from "../../../test/scenarios/under-the-ash-mountains/screens.ts";
import { captionOf, fitsCaption } from "../chrome/top-bar-layout.ts";
import { previewCards } from "../cards/table-preview.ts";
import { deepsMark } from "../readouts/mordor/deeps-mark.ts";
import { deckClockNote } from "../readouts/mordor/ash-mountains.ts";
import { scenarioDials, seatMarks } from "../readouts/scenario-dials.ts";
import { ASKS } from "../words/asks/under-the-ash-mountains.ts";

const ID = "under-the-ash-mountains";
const deck = (count: number) => Array.from({ length: count }, () => "filler");
const built = (layout: Layout) => tableFromLayout(ID, { phase: "Quest", stage: "22106", side: "B", ...layout });
const dialsOf = (layout: Layout) => {
  const made = built(layout);
  return scenarioDials(made.state, made.ctx, (code) => made.cards.get(code)?.name ?? code);
};

describe("the Discard dial and the deck marks (22106:B:2, 22107:B:2)", () => {
  it("says X, 1 more than the quest cards in play, and lists each deck", () => {
    const [discard] = dialsOf({ seats: 2, deckOf: deck(31) });
    expect(discard).toMatchObject({ id: "discard", testID: "ash-discard", label: "Discard", value: 2 });
    expect(discard?.warn).toBeUndefined();
    expect(discard?.note).toContain("Player 1's deck: 31 cards. Player 2's deck: 31 cards.");
    const withSide = dialsOf({ seats: 2, deckOf: deck(31), staging: ["22092"] })[0];
    expect(withSide?.value).toBe(3);
  });

  it("warns critical and names the deck the end of the round empties", () => {
    const made = built({ seats: 2, deckOf: deck(5) });
    const trimmed = { ...made.state, seats: [made.state.seats[0], { ...made.state.seats[1], deck: made.state.seats[1].deck.slice(0, 2) }] } as unknown as ScenarioState;
    const [discard] = scenarioDials(trimmed, made.ctx, (code) => code);
    expect(discard?.warn).toEqual({ level: "critical", words: "The end of this round empties Player 2's deck and eliminates that player" });
    const marks = seatMarks(trimmed, made.ctx);
    expect(marks.map((mark) => mark.label)).toEqual(["P1 \u00b7 Deck 5", "P2 \u00b7 Deck 2"]);
    expect(marks[0]?.warn).toBeUndefined();
    expect(marks[0]?.captionDanger).toBeUndefined();
    expect(marks[1]).toMatchObject({ captionDanger: true, short: "! Deck 2" });
    // The threat disc keeps its own look (no warn); the warning is spoken once, at the head of the note.
    expect(marks[1]?.warn).toBeUndefined();
    expect(marks[1]?.note?.startsWith("The end of this round empties Player 2's deck and eliminates that player. ")).toBe(true);
    expect(marks[1]?.note?.match(/empties/g)).toHaveLength(1);
  });

  it("warns near when a deck lasts 2 rounds at most, and says the game is lost when no seat is left", () => {
    const made = built({ seats: 1, deckOf: deck(4) });
    const near = scenarioDials(made.state, made.ctx, (code) => code)[0];
    expect(near?.warn).toEqual({ level: "near", words: "Your deck lasts 2 more rounds at most" });
    const solo = dialsOf({ seats: 1, deckOf: deck(2) })[0]?.warn;
    expect(solo).toEqual({ level: "critical", words: "The end of this round empties your deck and eliminates you. The game is lost" });
    // Two seats, one already out: the only living seat emptying loses the game.
    const two = built({ seats: 2, deckOf: deck(2) });
    const out = { ...two.state, seats: [two.state.seats[0], { ...two.state.seats[1], eliminated: true }] } as unknown as ScenarioState;
    expect(scenarioDials(out, two.ctx, (code) => code)[0]?.warn?.words).toBe("The end of this round empties Player 1's deck and eliminates that player. The game is lost");
    expect(solo?.words.endsWith(".")).toBe(false);
  });

  it("says you and Deck solo, and every caption fits the 46 pt dial at 667 by 375", () => {
    const solo = built({ seats: 1, deckOf: deck(40) });
    const marks = seatMarks(solo.state, solo.ctx);
    expect(marks.map((mark) => mark.label)).toEqual(["Deck 40"]);
    expect(marks[0]?.note).toContain("At the end of each round 2 are discarded");
    expect(scenarioDials(solo.state, solo.ctx, (code) => code)[0]?.note).toContain("you discard 2 cards from the top of your deck");
    expect(scenarioDials(solo.state, solo.ctx, (code) => code)[0]?.note).toContain("With no card left in your deck you are eliminated.");
    // The caption names the noun and the count, and the critical one starts with a "!": each passes the caption check.
    for (const mark of [...marks, ...seatMarks(built({ seats: 2, deckOf: deck(40) }).state, built({ seats: 2, deckOf: deck(40) }).ctx), ...seatMarks(built({ seats: 1, deckOf: deck(1) }).state, built({ seats: 1, deckOf: deck(1) }).ctx)]) {
      expect(fitsCaption(captionOf(mark.label, mark.short)), mark.label).toBe(true);
      expect(captionOf(mark.label, mark.short), mark.label).toMatch(/Deck \d+$/);
    }
  });

  it("the preview of the quest card says the clock under End of the round, with the warning", () => {
    const made = built({ seats: 1, deckOf: deck(1) });
    const stage = made.state.questStage ?? "";
    expect(deckClockNote(made.state, made.ctx, stage)).toContain("The end of this round empties your deck and eliminates you. The game is lost.");
    expect(deckClockNote(made.state, made.ctx, "other")).toBeNull();
    const shown = previewCards(made.state, made.ctx, stage, () => ({ name: "Stage", source: null }), (id) => id, []);
    expect(shown.cards[shown.start]).toMatchObject({ noteTitle: "End of the round" });
    expect(shown.cards[shown.start]?.note).toContain("you discard");
    const other = tableFromLayout("the-city-of-ulfast", { phase: "Quest", stage: "22050", staging: [] });
    expect(deckClockNote(other.state, other.ctx, other.state.questStage ?? "")).toBeNull();
  });

  it("is absent on a stage with no discard and in any other scenario", () => {
    const early = tableFromLayout(ID, { phase: "Quest", stage: "22106", side: "A", seats: 2, deckOf: deck(5) });
    expect(seatMarks(early.state, early.ctx)).toEqual([]);
    const other = tableFromLayout("the-city-of-ulfast", { phase: "Quest", stage: "22050", staging: [] });
    expect(scenarioDials(other.state, other.ctx, (code) => code).map((dial) => dial.id)).not.toContain("discard");
  });
});

describe("the Tunnels dial (22092:A:3)", () => {
  it("counts the resources against the 3 that let progress in, as a goal", () => {
    const tunnels = dialsOf({ seats: 1, deckOf: deck(9), staging: [{ code: "22092", resources: 2 }] }).find((dial) => dial.id === "tunnels");
    expect(tunnels).toMatchObject({ testID: "ash-tunnels", label: "Tunnels", value: 2, limit: 3, goal: true, limitWords: "3 resources let progress be placed here" });
    expect(tunnels?.note).toContain("No progress can be placed on it until it holds 3 resources (not progress).");
    const open = dialsOf({ seats: 1, deckOf: deck(9), staging: [{ code: "22092", resources: 3 }] }).find((dial) => dial.id === "tunnels");
    expect(open?.note).toContain("Progress can be placed now.");
  });
});

describe("the Cap dial (22099:A:2)", () => {
  it("counts the progress placed on the main quest this round against the 5 while the Patrol is staged", () => {
    const cap = dialsOf({ seats: 1, deckOf: deck(9), progressPlaced: 3, staging: ["22099"] }).find((dial) => dial.id === "cap");
    expect(cap).toMatchObject({ testID: "ash-cap", label: "Cap", value: 3, limit: 5, limitWords: "No more than 5 progress on the main quest each round" });
    expect(cap?.note).toContain("A current side quest takes progress with no cap");
    expect(cap?.warn).toBeUndefined();
    const full = dialsOf({ seats: 1, deckOf: deck(9), progressPlaced: 5, staging: ["22099"] }).find((dial) => dial.id === "cap");
    expect(full?.warn?.level).toBe("near");
  });

  it("is absent while the Patrol is not staged", () => {
    expect(dialsOf({ seats: 1, deckOf: deck(9) }).map((dial) => dial.id)).not.toContain("cap");
  });
});

describe("the Deeps dial (22101:A:1)", () => {
  it("counts the cards under Hideous Deeps and says whose, and the seat note names the owner's cards", () => {
    const made = built({ seats: 2, deckOf: deck(25), staging: ["22101"] });
    const host = idOf(made.state, "22101");
    let state = made.state;
    for (const [index, seat] of [0, 0, 1].entries()) {
      const spawned = spawn(state, "filler", { zone: "under", locationId: host });
      state = updateCard(spawned.state, spawned.id, { owner: seat, stackedAt: index });
    }
    const deeps = scenarioDials(state, made.ctx, (code) => code).find((dial) => dial.id === "deeps");
    expect(deeps).toMatchObject({ testID: "ash-deeps", label: "Deeps", value: 3, cardId: host });
    expect(deeps?.note).toContain("2 are from Player 1's deck. 1 is from Player 2's deck.");
    expect(seatMarks(state, made.ctx)[0]?.note).toContain("2 cards of Player 1's deck lie facedown under Hideous Deeps");
    expect(dialsOf({ seats: 1, deckOf: deck(9) }).map((dial) => dial.id)).not.toContain("deeps");
    // The card itself wears the count, and a Deeps with nothing under it wears none.
    expect(deepsMark(state, host)).toMatchObject({ text: "3 under", count: 3 });
    expect(deepsMark(made.state, host)).toBeNull();
    expect(deepsMark(state, idOf(state, "filler"))).toBeNull();
  });
});

describe("the caution on a deck discard (22098:A:2)", () => {
  // Spawn of Shelob engages the first player: the sheet of its choice, as the Tap again caution on the discard row says it.
  const sheetJson = (deckCount: number, layout: Layout = {}): string => {
    const made = tableFromLayout(ID, { phase: "Encounter", stage: "22106", side: "B", staging: ["22098"], threat: [45, 45], deckOf: deck(deckCount), ...layout });
    const engaged = send({ state: syncConstants(made.state, made.ctx), steps: [] }, { type: "Engage", enemyId: idOf(made.state, "22098") }, made.ctx).state;
    const names: SheetNames = { card: (id) => made.cards.get(engaged.cards[id]?.code ?? "")?.name ?? id, line: () => null };
    return JSON.stringify(sheetFor(engaged, made.ctx, legalIntents(engaged, made.ctx), names));
  };
  it("says the deck would be empty when the discard empties it, and the game is lost solo", () => {
    expect(sheetJson(1)).toContain("Tap again: your deck would be empty and you would be eliminated at the end of the round. The game is lost");
  });
  it("arms too when the deck after the discard holds X or fewer cards, and not above", () => {
    // X is 2 (the main quest alone): a deck of 3 holds 2 after the discard.
    expect(sheetJson(3)).toContain("Tap again: the end of this round would empty your deck and eliminate you. The game is lost");
    expect(sheetJson(4)).not.toContain("Tap again");
  });
  it("does not say the game is lost two-handed", () => {
    const text = sheetJson(3, { seats: 2 });
    expect(text).toContain("Tap again: the end of this round would empty your deck and eliminate you");
    expect(text).not.toContain("The game is lost");
  });
});

describe("the asks and the moments", () => {
  it("words only this scenario's own cards", () => {
    expect(Object.keys(ASKS).every((key) => /^(2209|2210)/.test(key))).toBe(true);
  });

  it("builds the Deeps moment with the cards owned", () => {
    const moment = screens.find((one) => one.name === "deeps-count")!;
    const made = tableFromLayout(ID, moment.layout);
    expect(scenarioDials(made.state, made.ctx, (code) => code).find((dial) => dial.id === "deeps")).toMatchObject({ value: 3 });
  });

  it("builds each shot moment with the piece it names", () => {
    const wanted: Record<string, string> = { "deck-clock": "discard", "deck-empties": "discard", "tunnels-and-patrol": "cap", "deeps-count": "deeps" };
    for (const moment of screens) {
      const made = tableFromLayout(ID, moment.layout);
      expect(scenarioDials(made.state, made.ctx, (code) => made.cards.get(code)?.name ?? code).map((dial) => dial.id), moment.name).toContain(wanted[moment.name]);
    }
  });
});

describe("the words of the end-of-round deck discard (22106:B:2)", () => {
  const step = (seat: number, count: number) => ({ kind: "deckDiscard" as const, seat, count, cause: UNATTRIBUTED });
  const logNames: LogNames = { card: (id) => id, code: (code) => code, effectCard: () => null, rule: (id) => id, line: () => null };
  const textOf = (steps: ReturnType<typeof step>[]): string[] => logLines(steps, logNames).map((line) => line.text);
  it("tells the log and the banner by player two-handed", () => {
    const made = built({ seats: 2, deckOf: deck(5) });
    expect(textOf([step(0, 2), step(1, 1)])).toEqual(["Player 1 discards 2 cards from the top of their deck", "Player 2 discards 1 card from the top of their deck"]);
    const moment = momentOf(made.state, made.state, [step(1, 2)], { card: (id) => id });
    expect(moment?.lines.map((line) => line.text)).toContain("Player 2 discards 2 cards from the top of their deck");
  });
  it("says you and your deck solo", () => {
    const made = built({ seats: 1, deckOf: deck(5) });
    expect(textOf([step(0, 2)])).toEqual(["Player 1 discards 2 cards from the top of their deck"]);
    const moment = momentOf(made.state, made.state, [step(0, 2)], { card: (id) => id });
    expect(moment?.lines.map((line) => line.text)).toContain("You discard 2 cards from the top of your deck");
  });
});
