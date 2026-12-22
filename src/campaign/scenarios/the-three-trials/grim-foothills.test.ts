import { describe, expect, it } from "vitest";

import type { Effect, Instruction } from "../../../catalog/boundary.ts";
import { finish, idOf, idsOf, opened, resolveRecords, run, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

// Rules: rr.step-3-4, rr.active-location, rr.explored (data/rules/entries.json); ledger line 08052:A:3, "While Grim Foothills is in the staging area, progress must be placed on Grim Foothills before it can be placed on the active location"
// (docs/scenarios/the-ring-maker/the-three-trials.md). Grim Foothills and Cursed Forest (the active location here) have 3 quest points; the trial stage has none, so it keeps all progress.
const STAGE = "08036";
const ACTIVE = "08051";
const BANK = "08052";

const table = ({ effects, ...layout }: Layout & { effects?: readonly Effect[] } = {}) =>
  tableFromLayout("the-three-trials", { stage: STAGE, phase: "Quest", active: ACTIVE, staging: [BANK], ...layout }, effects ? { effects } : {});
type Made = ReturnType<typeof table>;

const progress = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? 0;
// An explored location leaves play, so the progress is read off the steps.
function placedBy(made: Made, instruction: Instruction) {
  const steps: EngineStep[] = [];
  const state = opened(made).state;
  const after = run(made, state, instruction, { steps });
  const on = (code: string): number => idsOf(state, code).reduce((sum, id) => sum + steps.reduce((total, step) => total + (step.kind === "progress" && step.targetId === id ? step.amount : 0), 0), 0);
  return { after, on };
}
const onQuest = (amount: number): Instruction => ({ verb: "PlaceQuestProgress", perPlayer: amount });
const onActive = (amount: number): Instruction => ({ verb: "PlaceProgressOn", amount, target: "activeLocation" });

describe("Grim Foothills takes progress before the active location (08052:A:3)", () => {
  it("08052:A:3 questing successfully places progress on it first", () => {
    const made = table();
    const state = opened(made).state;
    const committed = send({ state, steps: [] }, { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
    const done = send(committed, { type: "Pass" }, made.ctx);
    // Willpower 4 against the 1 Threat of the location (one player): 3 progress, all of it on Grim Foothills.
    expect(done.state.cards[idOf(state, BANK)]?.zone).not.toBe("staging");
    expect(progress(done.state, ACTIVE)).toBe(0);
  });

  it("08052:A:3 progress a card effect places on the quest goes on it first, the excess on the active location and then the quest", () => {
    const some = placedBy(table(), onQuest(2));
    expect([some.on(BANK), some.on(ACTIVE), some.on(STAGE)]).toEqual([2, 0, 0]);
    const excess = placedBy(table(), onQuest(8));
    expect([excess.on(BANK), excess.on(ACTIVE), excess.on(STAGE)]).toEqual([3, 3, 2]);
  });

  it("08052:A:3 progress an effect places on the active location itself goes on it first", () => {
    const some = placedBy(table(), onActive(2));
    expect([some.on(BANK), some.on(ACTIVE)]).toEqual([2, 0]);
    const excess = placedBy(table(), onActive(5));
    expect([excess.on(BANK), excess.on(ACTIVE)]).toEqual([3, 2]);
  });

  it("08052:A:3 an effect that places progress on the quest card, past the active location, leaves it alone", () => {
    const made = table({ effects: [{ id: "test", cardCode: STAGE, lines: [], timing: "action", instructions: [{ verb: "Pick", pick: { type: "card", control: "any", questCard: true } }, { verb: "PlaceProgressOnQuestCard", amount: 2 }] }] });
    const done = finish(resolveRecords(opened(made).state, made.ctx, STAGE, "action", idOf(made.state, STAGE)), made.ctx);
    expect([progress(done.state, BANK), progress(done.state, ACTIVE), progress(done.state, STAGE)]).toEqual([0, 0, 2]);
  });

  it("08052:A:3 with no active location the quest takes its progress: the line names the active location only", () => {
    const none = placedBy(table({ active: undefined }), onQuest(2));
    expect([none.on(BANK), none.on(STAGE)]).toEqual([0, 2]);
  });

  it("08052:A:3 two copies take it in turn", () => {
    const two = table({ staging: [BANK, { code: BANK, progress: 2 }] });
    const state = opened(two).state;
    const after = run(two, state, onQuest(4));
    const [first, second] = idsOf(state, BANK);
    expect(after.cards[first!]?.zone).not.toBe("staging");
    expect(after.cards[second!]?.zone).not.toBe("staging");
    expect(after.cards[idOf(state, ACTIVE)]?.progress).toBe(0);
  });

  it("08052:A:3 the first player names the copy that takes it first when the order of two matters", () => {
    const two = table({ staging: [BANK, { code: BANK, progress: 2 }] });
    const state = opened(two).state;
    const asked = run(two, state, onQuest(2));
    expect(asked.window?.kind).toBe("choose");
    const [fresh, started] = idsOf(state, BANK);
    const done = finish({ state: asked, steps: [] }, two.ctx, () => fresh!);
    expect([done.state.cards[fresh!]?.progress, done.state.cards[started!]?.progress]).toEqual([2, 2]);
    expect(done.state.cards[idOf(state, ACTIVE)]?.progress).toBe(0);
  });

  it("08052:A:3 asks nothing when two copies hold the same", () => {
    const after = placedBy(table({ staging: [BANK, BANK] }), onQuest(2));
    expect(after.after.window?.kind).not.toBe("choose");
    expect(after.on(BANK)).toBe(2);
  });
});
