// Rules: rm.time-x, rm.parallel-stages, rr.forced, rr.quest-advancement, rr.quest-cards-quest-deck, rr.cannot (data/rules/entries.json); ledger lines 903408:B:1, 903408:B:2, 903408:B:3, 903408:B:4, 903409:A:1, 903409:B:1, 903409:B:2.
// The two Nightmare quest cards (Through the Marsh 903408 and Lost in the Swanfleet 903409) join the random sets of the scenario's stages: the lines they print in common with the printed stages (Time X, the last-counter advance to a different stage, the defeat that goes to a random stage 3A), each as a line spec, and the lines of their own.
import { expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { flagged, updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, resolveRecords, run, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

const STAGE_2 = ["08095", "08096", "08097", "903408"];
const STAGE_3 = ["08098", "08099", "08100", "903409"];
const MARSH_DWELLER = "08103";
const codeOf = (state: ScenarioState, id: string | null | undefined): string | undefined => (id ? state.cards[id]?.code : undefined);
// The layout lays the stages before the current one aside; in a game the other stages of the set wait in the quest deck, as stage 1B leaves them.
const table = (effects: readonly Effect[], layout: Layout) => {
  const made = tableFromLayout("the-nin-in-eilph", layout, { effects });
  const waiting = Object.values(made.state.cards).filter((card) => card.zone === "setAside" && [...STAGE_2, ...STAGE_3].includes(card.code));
  const state = waiting.reduce((next, card) => updateCard(next, card.id, { zone: "questDeck" }), made.state);
  return { ...made, state: { ...state, questDeck: [...state.questDeck, ...waiting.map((card) => card.id)] } };
};

lineSpec("903408:B:1", "Through the Marsh (Nightmare): Time 3", (effects) => {
  const t = table(effects, { stage: "903409" });
  const back = run(t, t.state, { verb: "AdvanceToStage", code: "903408" });
  expect(codeOf(back, back.questStage)).toBe("903408");
  expect(back.cards[back.questStage ?? ""]?.resources).toBe(3);
});

lineSpec("903409:B:1", "Lost in the Swanfleet (Nightmare): Time 3", (effects) => {
  const t = table(effects, { stage: "903408" });
  const back = run(t, t.state, { verb: "AdvanceToStage", code: "903409" });
  expect(codeOf(back, back.questStage)).toBe("903409");
  expect(back.cards[back.questStage ?? ""]?.resources).toBe(3);
});

// "After the last time counter is removed from this stage, advance to a different stage <n>A at random. Return this stage to the quest deck."
const returnsAfterLastCounter = (code: string, set: readonly string[]) => (effects: readonly Effect[]): void => {
  for (const seed of [1, 2, 3, 4]) {
    const t = table(effects, { stage: code, phase: "Refresh", seed });
    const stage = t.state.questStage ?? "";
    const done = settle(updateCard(t.state, stage, { resources: 1 }), t.ctx, []);
    const now = codeOf(done, done.questStage) ?? "";
    expect(set).toContain(now);
    expect(now).not.toBe(code);
    expect(done.questDeck.some((id) => done.cards[id]?.code === code)).toBe(true);
    expect(done.cards[stage]).toMatchObject({ progress: 0, resources: 0 });
  }
};
lineSpec("903408:B:2", "Through the Marsh (Nightmare): the last counter takes the quest to a different stage 2A and returns this stage", returnsAfterLastCounter("903408", STAGE_2));
lineSpec("903409:B:2", "Lost in the Swanfleet (Nightmare): the last counter takes the quest to a different stage 3A and returns this stage", returnsAfterLastCounter("903409", STAGE_3));

lineSpec("903408:B:4", "Through the Marsh (Nightmare): defeating the stage takes the quest to a random stage 3A", (effects) => {
  const reached = new Set<string>();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const t = table(effects, { stage: "903408", seed });
    const done = run(t, t.state, { verb: "AdvanceStage" }, { sourceId: t.state.questStage ?? "" });
    expect(STAGE_3).toContain(codeOf(done, done.questStage) ?? "");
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
