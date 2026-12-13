// Rules: alep.multiple-stages, alep.west-and-east (data/rules/entries.json); ledger lines 502001:A:1, 502006:A:2 (docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md, Table). The table of The Siege of Erebor: the stages dial and its grid, the North dial and the words of the stage choice.
import { describe, expect, it } from "vitest";

import { fresh } from "../../../test/scenarios/the-siege-of-erebor/lines-kit.ts";
import { tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { ereborDials, stagesGrid } from "../readouts/standalone-scenarios/erebor.ts";
import { stageChoiceNote, stageChoiceRow } from "../readouts/standalone-scenarios/erebor-choice.ts";

describe("the Siege of Erebor table", () => {
  it("draws the stages west to east with their damage, threat and players, and Hold the North against the win check", async () => {
    const t = await fresh(undefined, 2);
    const nameOf = (code: string) => t.ctx.cards.get(code)?.name ?? code;
    const grid = stagesGrid(t.state, t.ctx, nameOf);
    expect(grid?.cells.map((cell) => cell.name)).toEqual(["Erebor 5", "Dale 4", "The Riverlands 3", "The Eastern Defenses 2"]);
    expect(grid?.cells[0]?.marks.map((mark) => mark.text)).toEqual(expect.arrayContaining(["P1", "P2"]));
    expect(grid?.cells[2]?.marks).toContainEqual({ kind: "tokens", text: "2" });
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
    expect(stageChoiceRow(choose, choose.options[0]!.id, t.state, t.ctx, nameOf)?.detail).toContain("Player 1 and Player 2 here");
    const other = tableFromLayout("the-old-forest", { staging: ["f0"] });
    expect(ereborDials(other.state, other.ctx, (code) => code)).toEqual([]);
    expect(stageChoiceNote(choose, other.state)).toBeNull();
  });
});
