// What a revealed card's When Revealed says and does (docs/design-system-table.md, Motion, Reveal): its printed paragraphs, its lasting effects in words,
// and whether its records change only what a step tells.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import { AUTHORED_EFFECTS as ANDUIN } from "../../effects/authored/journey-along-the-anduin.ts";
import { AUTHORED_EFFECTS as MIRKWOOD } from "../../effects/authored/passage-through-mirkwood.ts";

import { buildTable, sceneCards } from "../../../test/harness/scene.ts";
import { momentOf } from "../store/outcome.ts";

import { factsOf, TOLD, whenRevealedText } from "./reveal-effect.ts";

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
