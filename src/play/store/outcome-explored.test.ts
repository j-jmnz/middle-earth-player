// Rules: rr.explored, mec112.wizardry (data/rules/entries.json). The line for a location that leaves play (docs/design-system-table.md, Last move): explored wherever it was,
// in the staging area too, and discarded when an effect discards it; never "defeated", which is an enemy's word.
import { describe, expect, it } from "vitest";

import type { EngineStep } from "../../rules/core/intents.ts";
import { destroyCard } from "../../rules/core/destroy.ts";
import { printedOf } from "../../rules/core/printed.ts";
import { placeProgress } from "../../rules/interpret/effect-verbs.ts";
import { idOf, tableFromLayout } from "../../../test/harness/scene-kit.ts";

import { leftPlayVerb } from "./left-play.ts";
import { momentsOf } from "./outcome.ts";

const VENT = "143057";

function setup() {
  // Breaking Isengard (143079), with Steaming Vent in the staging area (the table of issue 645).
  const made = tableFromLayout("the-road-to-isengard", { stage: "143079", phase: "Quest", staging: [VENT] });
  const id = idOf(made.state, VENT);
  const codeOf = (cardId: string) => made.state.cards[cardId]?.code ?? cardId;
  const names = { card: (cardId: string) => printedOf(made.ctx.cards, codeOf(cardId)).name, typeOf: (cardId: string) => printedOf(made.ctx.cards, codeOf(cardId)).type };
  return { ...made, id, names };
}

const texts = (moment: { lines: readonly { text: string }[] } | null) => moment?.lines.map((line) => line.text) ?? [];

describe("a location that leaves the staging area", () => {
  it("is explored when its progress reaches its quest points (Breaking Isengard's Quest Action on Steaming Vent)", () => {
    const { state, ctx, id, names } = setup();
    const steps: EngineStep[] = [];
    const after = placeProgress(state, id, 4, ctx, steps);
    expect(after.cards[id]?.zone).not.toBe("staging");
    const lines = texts(momentsOf(state, after, steps, names).full);
    expect(lines).toContain("Steaming Vent is explored");
    expect(lines.join(" ")).not.toContain("defeated");
  });

  it("is discarded when an effect discards it", () => {
    const { state, ctx, id, names } = setup();
    const steps: EngineStep[] = [];
    const after = destroyCard(state, id, ctx.cards, steps);
    expect(texts(momentsOf(state, after, steps, names).full)).toContain("Steaming Vent is discarded");
  });

  it("is explored when it held progress from an earlier intent (the sweep explores it when its quest points drop)", () => {
    const { state, ctx, id, names } = setup();
    const held = { ...state, cards: { ...state.cards, [id]: { ...state.cards[id]!, progress: 3 } } };
    const steps: EngineStep[] = [];
    const after = destroyCard(held, id, ctx.cards, steps, true);
    expect(texts(momentsOf(held, after, steps, names).full)).toContain("Steaming Vent is explored");
  });

  it("does not count progress taken off it as progress placed", () => {
    const { state, id, names } = setup();
    const steps: EngineStep[] = [{ kind: "progress", targetId: id, amount: -2, cause: { rule: "rr.explored" } } as EngineStep, { kind: "destroy", targetId: id }];
    expect(leftPlayVerb(state, steps, 1, id, names.typeOf)).toBe("discarded");
  });
});
