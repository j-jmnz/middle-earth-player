// Rules: rm.time-x, rm.parallel-stages, rr.forced, rr.quest-advancement, rr.quest-cards-quest-deck (data/rules/entries.json); ledger lines 08095:B:1, 08096:B:1, 08096:B:2, 08096:B:4, 08097:B:1, 08097:B:2, 08097:B:4, 08098:B:1, 08099:B:1, 08099:B:2, 08100:B:1, 08100:B:2, 08101:B:1.
// The lines the eight stages print in common (Time X, the last-counter advance to a different stage and the defeat that goes to a random stage 3A), each as a line spec: the check runs on the records and must fail without the line's records (test/harness/line-spec.ts).
import { expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { run } from "../../../../test/harness/scene-kit.ts";
import { codeOf, hasTime, returnsAfterLastCounter, STAGE_2, STAGE_3, table } from "./stage-kit.ts";

// "When the players defeat this stage, advance to a random stage 3A."
const goesToStageThree = (code: string) => (effects: readonly Effect[]): void => {
  const reached = new Set<string>();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const t = table(effects, { stage: code, seed });
    const done = run(t, t.state, { verb: "AdvanceStage" }, { sourceId: t.state.questStage ?? "" });
    expect(STAGE_3).toContain(codeOf(done, done.questStage) ?? "");
    expect(done.questDeck.some((id) => done.cards[id]?.code === code)).toBe(false);
    reached.add(codeOf(done, done.questStage) ?? "");
  }
  // At random: the three stages are not taken in their printed order.
  expect(reached.size).toBeGreaterThan(1);
};

lineSpec("08095:B:1", "Through the Marsh: Time 3", hasTime("08095", 3));
lineSpec("08096:B:1", "Through the Marsh: Time 3", hasTime("08096", 3));
lineSpec("08097:B:1", "Through the Marsh: Time 3", hasTime("08097", 3));
lineSpec("08098:B:1", "Lost in the Swanfleet: Time 3", hasTime("08098", 3));
lineSpec("08099:B:1", "Lost in the Swanfleet: Time 3", hasTime("08099", 3));
lineSpec("08100:B:1", "Lost in the Swanfleet: Time 3", hasTime("08100", 3));
lineSpec("08101:B:1", "Out of the Swamp: Time 2", hasTime("08101", 2));

lineSpec("08096:B:2", "Through the Marsh: the last counter takes the quest to a different stage 2A and returns this stage", returnsAfterLastCounter("08096", STAGE_2));
lineSpec("08097:B:2", "Through the Marsh: the last counter takes the quest to a different stage 2A and returns this stage", returnsAfterLastCounter("08097", STAGE_2));
lineSpec("08099:B:2", "Lost in the Swanfleet: the last counter takes the quest to a different stage 3A and returns this stage", returnsAfterLastCounter("08099", STAGE_3));
lineSpec("08100:B:2", "Lost in the Swanfleet: the last counter takes the quest to a different stage 3A and returns this stage", returnsAfterLastCounter("08100", STAGE_3));

lineSpec("08096:B:4", "Through the Marsh: defeating the stage takes the quest to a random stage 3A", goesToStageThree("08096"));
lineSpec("08097:B:4", "Through the Marsh: defeating the stage takes the quest to a random stage 3A", goesToStageThree("08097"));
