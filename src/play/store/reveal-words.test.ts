// The line under a revealed card (docs/design-system-table.md, Motion, Reveal; issue #448): its own steps in the log's words, where it went
// when they have none, and how much of it fits.
import { describe, expect, it } from "vitest";

import type { EngineStep } from "../../rules/core/intents.ts";
import { updateCard } from "../../rules/core/state.ts";

import { revealCaption, revealLines } from "./reveal-words.ts";
import { twoHanded } from "./seat-fixture.ts";

const { state, seats, staging } = twoHanded();
const wolf = staging[0] ?? "";
const names: Record<string, string> = { [seats[0].hero]: "Aragorn", [seats[1].hero]: "Gimli", [wolf]: "Wolf" };
const card = (cardId: string) => names[cardId] ?? cardId;
const effect = { effect: "foe:whenRevealed:1", line: "foe:A:1" };

describe("revealLines", () => {
  it("tells the card's own steps as the log does", () => {
    const steps: EngineStep[] = [
      { kind: "damage", targetId: seats[0].hero, amount: 1, cause: effect },
      { kind: "damage", targetId: seats[1].hero, amount: 2, cause: effect },
    ];
    expect(revealLines({ cardId: wolf, before: state, after: state, steps }, card)).toEqual(["1 damage on Aragorn", "2 damage on Gimli"]);
  });

  it("says where the card went when its steps have no words", () => {
    expect(revealLines({ cardId: wolf, before: state, after: state, steps: [] }, card)).toEqual(["Added to the staging area"]);
    expect(revealLines({ cardId: wolf, before: state, after: updateCard(state, wolf, { zone: "encounterDiscard" }), steps: [] }, card)).toEqual(["Discarded"]);
    expect(revealLines({ cardId: wolf, before: state, after: updateCard(state, wolf, { zone: "engaged", controller: 1 }), steps: [] }, card)).toEqual(["Engages Player 2"]);
    expect(revealLines({ cardId: wolf, before: state, after: updateCard(state, wolf, { zone: "activeLocation" }), steps: [] }, card)).toEqual(["Becomes the active location"]);
  });

  it("does not tell a frame's push and pop", () => {
    const steps: EngineStep[] = [
      { kind: "push", frame: "whenRevealed", cardId: wolf, peril: false },
      { kind: "pop", frame: "whenRevealed", cardId: wolf, peril: false },
    ];
    expect(revealLines({ cardId: wolf, before: state, after: state, steps }, card)).toEqual(["Added to the staging area"]);
  });
});

describe("revealCaption", () => {
  const lines = ["1 damage on Aragorn", "1 damage on Éowyn", "1 damage on Gimli", "1 damage on Legolas"];
  const upTo = (most: number) => (text: string) => text.length <= most;

  it("counts the card among the tap's reveals only when there is more than one", () => {
    expect(revealCaption(0, 2, ["Discarded"], upTo(80))).toBe("1 of 2 · Discarded");
    expect(revealCaption(0, 1, ["Discarded"], upTo(80))).toBe("Discarded");
  });

  it("shows two sentences and counts the rest", () => {
    expect(revealCaption(1, 2, lines, upTo(80))).toBe("2 of 2 · 1 damage on Aragorn · 1 damage on Éowyn · +2 more");
  });

  it("falls to one sentence when two do not fit, and cuts that one when it does not", () => {
    expect(revealCaption(1, 2, lines, upTo(40))).toBe("2 of 2 · 1 damage on Aragorn · +3 more");
    expect(revealCaption(1, 2, lines, upTo(20))).toBe("2 of 2 · 1 damage o…");
    expect(revealCaption(1, 2, lines, upTo(20)).length).toBeLessThanOrEqual(20);
  });
});
