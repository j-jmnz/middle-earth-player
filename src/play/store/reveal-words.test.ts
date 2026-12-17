// The line under a revealed card (docs/design-system-table.md, Motion, Reveal): its own steps in the log's words, where it went
// when they have none, how much of it fits, and what its When Revealed says and does: its printed paragraphs, its lasting effects
// in words, and whether its records change only what a step tells.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { AUTHORED_EFFECTS as ANDUIN } from "../../effects/authored/journey-along-the-anduin.ts";
import { AUTHORED_EFFECTS as MIRKWOOD } from "../../effects/authored/passage-through-mirkwood.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import { updateCard } from "../../rules/core/state.ts";
import { buildTable, sceneCards } from "../../../test/harness/scene.ts";

import { momentOf } from "./outcome.ts";
import { CHANGED_NOTHING, factsOf, RESOLVING, revealCaption, revealLines, TOLD, whenRevealedText } from "./reveal-words.ts";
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

const recordsOf = (records: readonly Effect[], code: string) => records.filter((record) => record.cardCode === code);

describe("whenRevealedText", () => {
  it("keeps the paragraphs that start When Revealed, and is null for a card with none", () => {
    expect(whenRevealedText("When Revealed: Each player raises his threat by 1.\nShadow: Raise your threat by 3.")).toBe("When Revealed: Each player raises his threat by 1.");
    expect(whenRevealedText("Setup: Each player reveals 1 card.")).toBeNull();
    expect(whenRevealedText(null)).toBeNull();
  });
});

describe("factsOf", () => {
  it("says a lasting effect plainly, two holders of the same change once (Driven by Shadow, 01092:A:1)", () => {
    const facts = factsOf(recordsOf(MIRKWOOD, "01092"), "When Revealed: Each enemy and each location currently in the staging area gets +1 Threat until the end of the phase.");
    expect(facts.lasting).toEqual(["+1 Threat to each enemy and location in the staging area until the end of the phase"]);
    expect(facts.quiet).toBe(false);
    expect(facts.text).toMatch(/^When Revealed: Each enemy/);
  });

  it("is quiet for a card whose every change is a step the log tells (Pursued by Shadow, 01117:A:1)", () => {
    expect(factsOf(recordsOf(ANDUIN, "01117"), null)).toEqual({ text: null, lasting: [], quiet: true });
  });

  it("is not quiet for a card that asks or moves cards, and says nothing it cannot say plainly", () => {
    // Dol Guldur Orcs asks the first player to choose a character (01089:A:1); Eyes of the Forest discards events from hands (01079:A:1).
    expect(factsOf(recordsOf(MIRKWOOD, "01089"), null).quiet).toBe(false);
    expect(factsOf(recordsOf(MIRKWOOD, "01079"), null)).toEqual({ text: null, lasting: [], quiet: false });
    expect(factsOf([], null).quiet).toBe(false);
  });
});

describe("TOLD", () => {
  // A step of each kind a told verb makes, as the engine writes it.
  const SAMPLES: Partial<Record<EngineStep["kind"], EngineStep>> = {
    threat: { kind: "threat", seat: 0, amount: 1, cause: { rule: "rr.step-3-4" } },
    damage: { kind: "damage", targetId: "hero", amount: 1, cause: { rule: "rr.damage" } },
  };

  it("names only steps the last move's words tell, so a quiet reveal's change is said there", async () => {
    const table = buildTable(await sceneCards(), {});
    for (const kind of new Set(Object.values(TOLD))) {
      const step = SAMPLES[kind];
      if (!step) throw new Error(`no sample step for ${kind}`);
      expect(momentOf(table.state, table.state, [step], { card: (id) => id })?.lines.length ?? 0).toBeGreaterThan(0);
    }
  });
});
