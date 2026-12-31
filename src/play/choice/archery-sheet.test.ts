// Rules: mec109.archery (data/rules/entries.json), ruling 3.088: the archery sheet stops each character at its hit points and says what becomes of the damage they cannot take.
import { describe, expect, it } from "vitest";

import { updateCard } from "../../rules/core/state.ts";
import { table, CODES } from "../../../test/scenarios/the-druadan-forest/table.ts";
import { archerySheet } from "./combat-sheets.ts";
import type { SheetNames } from "./sheet-types.ts";

const names: SheetNames = { card: (id) => id, line: () => null };

describe("the archery sheet", () => {
  it("3.088 asks for the hit points left and says the rest is lost", () => {
    const made = table({ staging: [CODES.elite] });
    const [low, other] = made.state.seats[0]!.heroes as [string, string];
    const game = { ...updateCard(updateCard(made.state, low, { damage: 5 }), other, { damage: 4 }), window: { kind: "archery" as const, total: 9 } };
    const sheet = archerySheet(game, made.ctx, names, 9);
    if (sheet.kind !== "distribute") throw new Error("no distribute sheet");
    expect([sheet.title, sheet.total, sheet.options.map((item) => item.max)]).toEqual(["Archery 9", 3, [1, 2]]);
    expect(sheet.note).toContain("No character can take 6 of the damage. It is lost.");
  });
});
