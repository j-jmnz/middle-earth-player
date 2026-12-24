// Rules: rr.step-3-4, mec109.multiple-staging-areas (data/rules/entries.json). "Characters committed to a quest are considered committed to that quest through the end of the quest phase":
// with separate stages, each seat's characters are still committed once both quests have resolved, so what a new stage reveals finds them; the phase's end clears them.
import { beforeAll, expect, it } from "vitest";

import { updateCard, withMode, type ScenarioState } from "../../../rules/core/state.ts";
import { resolutionStep } from "../../../rules/quest/stage-reveal.ts";
import { loadBreakingWorld, makeBreaking, type BreakingWorld } from "../../../../test/scenarios/breaking-of-the-fellowship/scene.ts";

let world: BreakingWorld;

beforeAll(async () => {
  world = await loadBreakingWorld();
});

it("keeps the characters of both seats committed through the resolution of separate stages, and clears them as the quest phase ends (rr.step-3-4)", () => {
  const table = makeBreaking(world, { seats: 2, stage: "separate", phase: "Quest", areas: [[], []] });
  const questing = [table.sam, table.heroes[1]?.[0] ?? ""];
  const committed = (state: ScenarioState) => Object.values(state.cards).filter((card) => card.committed).map((card) => card.id).sort();
  const start = questing.reduce((state, id) => updateCard(state, id, { committed: true }), withMode({ ...table.state, window: null }, "resolution"));
  const resolved = resolutionStep(start, table.ctx, []);
  expect(resolved.questResolved).toBe(true);
  expect(committed(resolved)).toEqual([...questing].sort());
  expect(committed(resolutionStep(resolved, table.ctx, []))).toEqual([]);
});
