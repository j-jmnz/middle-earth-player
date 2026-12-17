// Rules: alep.multiple-stages, alep.west-and-east (data/rules/entries.json); ledger lines 502001:A:1, 502006:A:2 (docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md, Table). The table of The Siege of Erebor: the stages dial and its grid, the North dial and the words of the stage choice.
import { describe, expect, it } from "vitest";

import { fresh } from "../../../test/scenarios/the-siege-of-erebor/lines-kit.ts";
import { tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { ereborDials, stagesGrid } from "../readouts/standalone-scenarios/erebor.ts";
import { stageChoiceNote, stageChoiceRow } from "../words/alep/erebor-choice.ts";
import { frameTitle } from "../choice/frame-title.ts";
import { nightMainNow, nightQuestNames } from "../words/scenarios/night.ts";
import { SIEGE_STAGE_FRAME } from "../../rules/families/alep-standalone/siege/choose.ts";

describe("the Siege of Erebor table", () => {
  it("draws the stages west to east with their damage, threat and players, and Hold the North against the win check", async () => {
    const t = await fresh(undefined, 2);
    const nameOf = (code: string) => t.ctx.cards.get(code)?.name ?? code;
    const grid = stagesGrid(t.state, t.ctx, nameOf);
    expect(grid?.cells.map((cell) => cell.name)).toEqual(["Erebor 5", "Dale 4", "The Riverlands 3", "The Eastern Defenses 2"]);
    expect(grid?.cells[0]?.marks.map((mark) => mark.text)).toEqual(expect.arrayContaining(["P1", "P2"]));
    // The damage against the damage that abandons the main quest (8 plus 1 for each of the 2 players).
    expect(grid?.cells[2]?.marks).toContainEqual({ kind: "damage", text: "2/10" });
    const dials = ereborDials(t.state, t.ctx, nameOf);
    expect(dials.map((dial) => dial.id)).toEqual(["stages", "north"]);
    expect(dials[1]).toMatchObject({ value: 0, limit: 8, goal: true });
    expect(dials[1]?.note).toContain("fewer enemies than stages");
  });

  it("words the stage choice with the stage, its place and what it holds, and nothing in another game", async () => {
    const t = await fresh(undefined, 2);
    const nameOf = (code: string) => t.ctx.cards.get(code)?.name ?? code;
    const window = t.state.window;
    expect(window?.kind).toBe("choose");
    const choose = { verb: "Choose" as const, who: "actor" as const, options: (window?.kind === "choose" ? window.options : []).map((id) => ({ id, instructions: [{ verb: "SetStage" as const, stage: 0 }] })) };
    expect(stageChoiceNote(choose, t.state)).toContain("choose the stage you are at for this round");
    expect(stageChoiceRow(choose, choose.options[0]!.id, t.state, t.ctx, nameOf)).toMatchObject({ label: "Erebor (stage 5, westmost)" });
    expect(stageChoiceRow(choose, choose.options[0]!.id, t.state, t.ctx, nameOf)?.detail).toBe("0/10 damage · 4 threat · P1, P2");
    const other = tableFromLayout("the-old-forest", { staging: ["f0"] });
    expect(ereborDials(other.state, other.ctx, (code) => code)).toEqual([]);
    expect(stageChoiceNote(choose, other.state)).toBeNull();
  });
});

describe("the Siege of Erebor table, one short of a limit", () => {
  const layout = { stages: ["502002", "502003", "502004", "502005"], stage: "502002", seats: 2 as const, siege: { at: [1, 3] as [number, number], damage: { 1: 9, 3: 4 }, staging: { 0: ["502013", "502011"], 1: ["502010", "502014"] }, north: 8, assault: "A" as const } };

  it("boxes the damage mark of a main quest one short of its limit, marks the stage the table shows and warns on the Stages dial", async () => {
    const t = tableFromLayout("the-siege-of-erebor", layout);
    const nameOf = (code: string) => t.ctx.cards.get(code)?.name ?? code;
    const grid = stagesGrid(t.state, t.ctx, nameOf);
    expect(grid?.cells[1]?.marks).toContainEqual({ kind: "damage", text: "9/10", warn: true });
    expect(grid?.cells[3]?.marks).toContainEqual({ kind: "damage", text: "4/10" });
    expect(grid?.cells.filter((cell) => cell.marks.some((mark) => mark.kind === "shown"))).toHaveLength(1);
    const stages = ereborDials(t.state, t.ctx, nameOf)[0];
    expect(stages?.warn).toMatchObject({ level: "near" });
    expect(stages?.warn?.words).toContain("Dale holds 9 of 10 damage");
    expect(stages?.cardId).toBe(Object.values(t.state.cards).find((card) => card.code === "502007")?.id);
    expect(grid?.legend.join(" ")).toContain("P1 and P2");
  });

  it("makes the North dial a plain one with the warning's edge while 8 tokens wait on the enemy count", async () => {
    const t = tableFromLayout("the-siege-of-erebor", layout);
    const north = ereborDials(t.state, t.ctx, (code) => t.ctx.cards.get(code)?.name ?? code)[1];
    expect(north).toMatchObject({ value: 8, limit: 8, warn: { level: "near" } });
    expect(north?.goal).toBeUndefined();
    const clear = tableFromLayout("the-siege-of-erebor", { ...layout, siege: { ...layout.siege, north: 5 } });
    expect(ereborDials(clear.state, clear.ctx, (code) => code)[1]).toMatchObject({ value: 5 });
    expect(ereborDials(clear.state, clear.ctx, (code) => code)[1]).toMatchObject({ goal: true });
    expect(ereborDials(clear.state, clear.ctx, (code) => code)[1]?.warn).toBeUndefined();
  });

  it("calls the middle of three stages the middle", async () => {
    const t = tableFromLayout("the-siege-of-erebor", { ...layout, siege: { ...layout.siege, gone: [3] } });
    const choose = { verb: "Choose" as const, who: "actor" as const, options: [0, 1, 2].map((stage) => ({ id: layout.stages[stage] === "502002" ? "x" : `${stage}`, instructions: [{ verb: "SetStage" as const, stage }] })) };
    const quests = (t.state.siege?.stages ?? []).filter((stage) => !stage.gone).map((stage) => stage.quest ?? "");
    const rows = quests.map((id) => stageChoiceRow(choose, id, t.state, t.ctx, (code) => code)?.label);
    expect(rows[1]).toContain("in the middle");
  });
});

describe("the Siege of Erebor sheets", () => {
  it("titles the stage choice with the round", async () => {
    const t = tableFromLayout("the-siege-of-erebor", { stages: ["502002", "502003", "502004", "502005"], stage: "502002", siege: { at: [0, 0] } });
    expect(frameTitle(SIEGE_STAGE_FRAME, t.state)).toBe(`Choose your stage (round ${t.state.round})`);
  });

  it("names the main quest of the first player's stage and the owner of each of two side quests of a title in the current-quest choice", async () => {
    const t = tableFromLayout("the-siege-of-erebor", { stages: ["502002", "502003", "502004", "502005"], stage: "502002", seats: 2, siege: { at: [1, 3], staging: { 0: ["502008", "502008"] } } });
    const [one, two] = (t.state.siege?.stages[0]?.staging ?? []).filter((id) => t.state.cards[id]?.code === "502008");
    const cards = { ...t.state.cards, [one!]: { ...t.state.cards[one!]!, owner: 0 }, [two!]: { ...t.state.cards[two!]!, owner: 1 } };
    const game = { ...t.state, cards };
    const choose = { verb: "Choose" as const, who: "actor" as const, options: [{ id: "main", instructions: [] }, ...[one!, two!].map((id) => ({ id, instructions: [{ verb: "MakeCurrentQuest" as const, card: id }] }))] };
    expect(nightMainNow(game, t.ctx, choose)?.name).toBe("Dale");
    expect(nightQuestNames(game, t.ctx, choose)).toEqual({ [one!]: "Iron Hills Reinforcements (Player 1's)", [two!]: "Iron Hills Reinforcements (Player 2's)" });
    const lone = nightQuestNames(game, t.ctx, { ...choose, options: choose.options.slice(0, 2) });
    expect(lone).toBeNull();
  });
});
