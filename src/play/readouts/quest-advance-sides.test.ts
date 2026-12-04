// Rules: rr.quest-cards-quest-deck, rr.reveal, rr.quest-advancement (data/rules/entries.json). The two sides of the stage on the quest advance
// screen and what its reveal did (quest-advance.ts), on Breaking of the Fellowship's stage 2 (test/scenarios/breaking-of-the-fellowship/scene.ts):
// The Company Divided's side A removes the Ring-bearer, sets each engagement cost to 0 and skips the travel phase (142062:A:1; issue #402).
import { beforeAll, describe, expect, it } from "vitest";

import type { EngineStep } from "../../rules/core/intents.ts";
import { settle } from "../../rules/engine/machine.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { runInstruction } from "../../rules/interpret/interpret.ts";
import { DIVIDED, GREAT_RIVER, loadBreakingWorld, makeBreaking, type BreakingWorld } from "../../../test/scenarios/breaking-of-the-fellowship/scene.ts";

import { sideText } from "../cards/ledger.ts";
import { flagWords } from "../words/table-flags.ts";
import { advancedTo, hasSideA, questView, revealedBy, revealLines } from "./quest-advance.ts";

let world: BreakingWorld;

beforeAll(async () => {
  world = await loadBreakingWorld();
});

// Stage 1B filled by questing, so the quest advances to stage 2A and its When Revealed resolves.
function advanceToDivided() {
  const table = makeBreaking(world, { stage: 1, progress: 0 });
  const steps: EngineStep[] = [];
  const placed = runInstruction({ ...table.state, window: null }, { verb: "ProgressQuest", amount: 30 }, { seat: 0, sourceId: table.state.questStage }, table.ctx, steps);
  const after = settle(syncConstants(placed, table.ctx), table.ctx, steps);
  return { table, after, steps };
}

describe("the stage's two sides on the quest advance screen", () => {
  it("offers side A when the stage lies on side B and side A has printed lines", () => {
    expect(hasSideA("B", sideText(DIVIDED, "A"))).toBe(true);
    // A stage shown on side A already (the Stormcaller's C side reads "up"), or a side A with no printed line, offers nothing more.
    expect(hasSideA("up", sideText(DIVIDED, "A"))).toBe(false);
    expect(hasSideA("B", null)).toBe(false);
  });

  it("lists what stage 2A's When Revealed did: the flags it set and the cards it removed from the game", () => {
    const { table, after, steps } = advanceToDivided();
    const stage = after.questStage ?? "";
    expect(after.cards[stage]?.code).toBe(DIVIDED);
    const advance = advancedTo({ seq: 7, kind: "sent", before: table.state, after, steps }, questView(after));
    expect(advance?.stageId).toBe(stage);
    expect(advance?.revealed?.flags).toEqual(expect.arrayContaining(["Skip the travel phase this round", "Reduce each enemy's engagement cost to 0"]));
    expect(advance?.revealed?.removed).toEqual(expect.arrayContaining([table.frodo, table.ring]));
    const names: Record<string, string> = { [table.frodo]: "Frodo Baggins", [table.ring ?? ""]: "The One Ring" };
    const lines = revealLines(advance?.revealed ?? { flags: [], removed: [] }, (id) => names[id] ?? id);
    expect(lines.at(-1)).toMatch(/^Removes (Frodo Baggins and The One Ring|The One Ring and Frodo Baggins) from the game$/);
  });

  it("lists nothing when no When Revealed of the stage resolved in the intent", () => {
    const { table, after, steps } = advanceToDivided();
    const stage = after.questStage ?? "";
    expect(table.state.cards[table.state.questStage ?? ""]?.code).toBe(GREAT_RIVER);
    // The same two states with the reveal's own steps left out: the removals and the flags are not told as the reveal's.
    const unrevealed = steps.filter((step) => !(step.kind === "push" && step.frame === "whenRevealed" && step.cardId === stage));
    expect(revealedBy(table.state, after, unrevealed, stage)).toBeNull();
    expect(revealedBy(table.state, after, steps, stage)).not.toBeNull();
  });
});

describe("the table flags in words", () => {
  it("words each flag as the card does, with this round only when a phase skip ends with the round", () => {
    expect(flagWords({ stat: "skipTravel", until: "endOfRound" })).toBe("Skip the travel phase this round");
    expect(flagWords({ stat: "skipCombat", until: "whileSourceInPlay" })).toBe("Skip the combat phase");
    expect(flagWords({ stat: "skipDraw", until: "endOfRound" })).toBe("Skip the draw cards step");
    expect(flagWords({ stat: "engagementCostZero", until: "endOfRound" })).toBe("Reduce each enemy's engagement cost to 0");
    expect(flagWords({ stat: "archeryBonus", until: "endOfRound" })).toBeNull();
  });
});
