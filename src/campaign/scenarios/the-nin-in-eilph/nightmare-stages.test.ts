// Rules: rm.time-x, rm.parallel-stages, rr.forced, rr.quest-advancement, rr.quest-cards-quest-deck, rr.cannot (data/rules/entries.json); ledger lines 903408:B:1, 903408:B:2, 903408:B:3, 903408:B:4, 903409:A:1, 903409:B:1, 903409:B:2.
// The two Nightmare quest cards (Through the Marsh 903408 and Lost in the Swanfleet 903409) join the random sets of the scenario's stages: the lines they print in common with the printed stages (Time X, the last-counter advance to a different stage, the defeat that goes to a random stage 3A), each as a line spec, and the lines of their own.
import { expect } from "vitest";

import { flagged } from "../../../rules/core/state.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, resolveRecords, run } from "../../../../test/harness/scene-kit.ts";
import { codeOf, hasTime, NIGHTMARE_STAGE_2, NIGHTMARE_STAGE_3, returnsAfterLastCounter, STAGE_2, STAGE_3, table } from "./stage-kit.ts";

const NIGHTMARE_SET_2 = [...STAGE_2, ...NIGHTMARE_STAGE_2];
const NIGHTMARE_SET_3 = [...STAGE_3, ...NIGHTMARE_STAGE_3];
const MARSH_DWELLER = "08103";

lineSpec("903408:B:1", "Through the Marsh (Nightmare): Time 3", hasTime("903408", 3, "903409"));
lineSpec("903409:B:1", "Lost in the Swanfleet (Nightmare): Time 3", hasTime("903409", 3, "903408"));

lineSpec("903408:B:2", "Through the Marsh (Nightmare): the last counter takes the quest to a different stage 2A and returns this stage", returnsAfterLastCounter("903408", NIGHTMARE_SET_2));
lineSpec("903409:B:2", "Lost in the Swanfleet (Nightmare): the last counter takes the quest to a different stage 3A and returns this stage", returnsAfterLastCounter("903409", NIGHTMARE_SET_3));

lineSpec("903408:B:4", "Through the Marsh (Nightmare): defeating the stage takes the quest to a random stage 3A", (effects) => {
  const reached = new Set<string>();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const t = table(effects, { stage: "903408", seed });
    const done = run(t, t.state, { verb: "AdvanceStage" }, { sourceId: t.state.questStage ?? "" });
    expect(NIGHTMARE_SET_3).toContain(codeOf(done, done.questStage) ?? "");
    expect(done.questDeck.some((id) => done.cards[id]?.code === "903408")).toBe(false);
    reached.add(codeOf(done, done.questStage) ?? "");
  }
  expect(reached.size).toBeGreaterThan(1);
});

lineSpec("903408:B:3", "Through the Marsh (Nightmare): allies enter play exhausted while it is the current stage", (effects) => {
  const t = table(effects, { stage: "903408" });
  expect(flagged(t.state, "table", "alliesEnterExhausted")).toBe(true);
  const other = table(effects, { stage: "08095" });
  expect(flagged(other.state, "table", "alliesEnterExhausted")).toBe(false);
});

lineSpec("903409:A:1", "Lost in the Swanfleet (Nightmare): each player's threat rises by 1 and the Ancient Marsh-dweller joins the staging area from out of play", (effects) => {
  const t = table(effects, { stage: "903409", side: "A", seats: 2, threat: [28, 30], setAside: [MARSH_DWELLER] });
  const done = resolveRecords(t.state, t.ctx, "903409", "whenRevealed", t.state.questStage ?? "").state;
  expect(done.seats[0].threat).toBe(29);
  expect(done.seats[1].threat).toBe(31);
  expect(done.cards[idOf(done, MARSH_DWELLER)]?.zone).toBe("staging");
});
