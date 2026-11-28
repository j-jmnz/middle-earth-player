// Rules: docs/scenarios/vengeance-of-mordor/under-the-ash-mountains.md (Table); ledger lines 22106:B:2, 22107:B:2, 22092:A:3, 22099:A:2, 22101:A:1, 22095:A:2, 22098:A:2, 22104:A:3.
// What the table says of Under the Ash Mountains' pieces: the Discard dial and the seat marks of the deck clock, the Tunnels dial, the Patrol's Cap dial, the Deeps count, and the owner named on each choice.
import { describe, expect, it } from "vitest";

import { updateCard } from "../../rules/core/state.ts";
import { spawn } from "../../rules/core/zones.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { idOf, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { screens } from "../../../test/scenarios/under-the-ash-mountains/screens.ts";
import { captionOf } from "../chrome/top-bar-layout.ts";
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
    expect(discard?.warn).toEqual({ level: "critical", words: "The end of this round empties Player 2's deck and eliminates that player." });
    const marks = seatMarks(trimmed, made.ctx);
    expect(marks.map((mark) => mark.label)).toEqual(["P1 5", "P2 2"]);
    expect(marks[0]?.warn).toBeUndefined();
    expect(marks[1]?.warn?.level).toBe("critical");
    expect(marks[1]?.note).toContain("Player 2 is eliminated");
  });

  it("says you and Deck solo, and the label passes the caption check at 667 by 375", () => {
    const solo = built({ seats: 1, deckOf: deck(40) });
    const marks = seatMarks(solo.state, solo.ctx);
    expect(marks.map((mark) => mark.label)).toEqual(["Deck 40"]);
    expect(dialsOf({ seats: 1, deckOf: deck(1) })[0]?.warn?.words).toBe("The end of this round empties your deck and eliminates you. The game is lost.");
    for (const label of ["P1 40", "P2 40", "Deck 40"]) expect(captionOf(label), label).toBe(label.replace(/^(P\d) /, "$1 · "));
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
    expect(tunnels?.note).toContain("No progress can be placed on it until it holds 3.");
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
    expect(deeps?.note).toContain("2 of Player 1's deck. 1 of Player 2's deck.");
    expect(seatMarks(state, made.ctx)[0]?.note).toContain("2 cards of Player 1's deck lie facedown under Hideous Deeps");
    expect(dialsOf({ seats: 1, deckOf: deck(9) }).map((dial) => dial.id)).not.toContain("deeps");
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
