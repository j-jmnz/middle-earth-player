// Rules: mec109.archery (data/rules/entries.json), ruling 3.088: the archery sheet stops each character at its hit points and says what becomes of the damage they cannot take.
import { describe, expect, it } from "vitest";

import { updateCard } from "../../rules/core/state.ts";
import { idsOf } from "../../../test/harness/scene-kit.ts";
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

  it("3.088 keeps what was assigned to the allies out of their room and says it is dealt with the rest", () => {
    const made = table({ staging: [CODES.elite], play: ["ally"] });
    const [hero] = made.state.seats[0]!.heroes as [string];
    const [ally] = idsOf(made.state, "ally") as [string];
    const game = { ...made.state, window: { kind: "archery" as const, total: 3, assigned: [{ cardId: ally, amount: 2 }] } };
    const sheet = archerySheet(game, made.ctx, names, 3);
    if (sheet.kind !== "distribute") throw new Error("no distribute sheet");
    expect(sheet.options.map((item) => item.id)).not.toContain(ally);
    expect(sheet.options.find((item) => item.id === hero)?.max).toBe(3);
    expect([sheet.total, sheet.note.includes("2 damage is already assigned.")]).toEqual([3, true]);
  });
});
