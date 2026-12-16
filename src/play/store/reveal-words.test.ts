// The line under a revealed card (docs/design-system-table.md, Motion, Reveal): its own steps in the log's words, where it went
// when they have none, and how much of it fits.
import { describe, expect, it } from "vitest";

import type { EngineStep } from "../../rules/core/intents.ts";
import { updateCard } from "../../rules/core/state.ts";

import { CHANGED_NOTHING, RESOLVING, revealCaption, revealLines } from "./reveal-words.ts";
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

describe("revealLines with the card's When Revealed", () => {
  const ran: EngineStep[] = [
    { kind: "push", frame: "whenRevealed", cardId: wolf, peril: false },
    { kind: "pop", frame: "whenRevealed", cardId: wolf, peril: false },
  ];
  const discarded = updateCard(state, wolf, { zone: "encounterDiscard" });
  const lasting = { text: null, lasting: ["+1 Threat to each enemy in the staging area until the end of the phase"], quiet: false };

  it("says that an effect that ran and whose every change is told changed nothing, then where the card went", () => {
    expect(revealLines({ cardId: wolf, before: state, after: discarded, steps: ran }, card, { text: null, lasting: [], quiet: true })).toEqual([CHANGED_NOTHING, "Discarded"]);
    // Not when it did not run, or when its records can change what no step tells.
    expect(revealLines({ cardId: wolf, before: state, after: discarded, steps: [] }, card, { text: null, lasting: [], quiet: true })).toEqual(["Discarded"]);
    expect(revealLines({ cardId: wolf, before: state, after: discarded, steps: ran }, card, { text: null, lasting: [], quiet: false })).toEqual(["Discarded"]);
  });

  it("names a lasting effect while it holds, or once the phase moved on and it may have ended", () => {
    const holds = { ...discarded, modifiers: [{ instanceId: "x", sourceId: wolf, stat: "threat" as const, amount: 1, until: "endOfPhase" as const }] };
    expect(revealLines({ cardId: wolf, before: state, after: holds, steps: ran }, card, lasting)).toEqual([...lasting.lasting, "Discarded"]);
    expect(revealLines({ cardId: wolf, before: state, after: { ...discarded, round: state.round + 1 }, steps: ran }, card, lasting)).toEqual([...lasting.lasting, "Discarded"]);
    expect(revealLines({ cardId: wolf, before: state, after: discarded, steps: ran }, card, lasting)).toEqual(["Discarded"]);
  });

  it("says the card is resolving while its When Revealed waits on the stack, never where it stands", () => {
    const waits = { ...state, stack: [...state.stack, { id: "f9", frame: "whenRevealed" as const, cardId: wolf, seat: 0, peril: false, step: 0, data: { kind: "none" as const } }] };
    expect(revealLines({ cardId: wolf, before: state, after: waits, steps: ran.slice(0, 1) }, card)).toEqual([RESOLVING]);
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

  it("falls to one sentence when two do not fit, and cuts that one when it does not, still counting the rest", () => {
    expect(revealCaption(1, 2, lines, upTo(40))).toBe("2 of 2 · 1 damage on Aragorn · +3 more");
    expect(revealCaption(1, 2, lines, upTo(30))).toBe("2 of 2 · 1 damage o… · +3 more");
    expect(revealCaption(1, 2, lines, upTo(30)).length).toBeLessThanOrEqual(30);
    expect(revealCaption(0, 1, ["Added to the staging area"], upTo(12))).toBe("Added to th…");
  });
});
