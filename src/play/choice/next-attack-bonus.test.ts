// Rules: rr.step-6-8-3 (data/rules/entries.json); ledger lines 12007:A:1, 19090:A:1 (data/printed).
// The attack sheet and the readout count the Attack a character keeps for its next attack (nextAttackBonus), as the engine does when the attack is declared.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { reduce } from "../../rules/engine/reduce.ts";
import { tableFromLayout } from "../../../test/harness/scene-kit.ts";

import { readoutFor } from "../readouts/readout.ts";
import { attackersSheet } from "./combat-sheets.ts";

// dh1 (Attack 2) keeps +3 for its next attack; the Forest Spider has Defense 1 and 4 hit points.
const made = tableFromLayout("passage-through-mirkwood", { phase: "PlayerAttacks", engaged: ["01096"], modified: [{ code: "dh1", from: "dh2", stats: [["nextAttackBonus", 3]] }] }, { effects: EFFECTS });
const idOf = (code: string) => Object.values(made.state.cards).find((card) => card.code === code)?.id ?? "";
const name = (id: string) => made.cards.get(made.state.cards[id]?.code ?? "")?.name ?? id;

describe("the attack sheet of a character with Attack for its next attack", () => {
  it("shows the Attack the engine strikes with", () => {
    const [hero, other, enemy] = [idOf("dh1"), idOf("dh2"), idOf("01096")];
    const sheet = attackersSheet(made.state, made.ctx, { card: name, line: () => null }, enemy);
    const attackOf = (id: string) => sheet.options.find((option) => option.id === id)?.stats?.map((stat) => stat.value);
    expect([attackOf(hero), attackOf(other)]).toEqual([[5], [2]]);
    const readout = readoutFor(made.state, made.ctx, sheet, { key: sheet.key, ids: [hero], shares: [] }, name);
    expect(readout?.stats.map((stat) => stat.value)).toEqual([5, 1]);
    expect(readout?.result).toContain("Forest Spider is destroyed");
    // The character that keeps nothing adds only its own Attack.
    expect(readoutFor(made.state, made.ctx, sheet, { key: sheet.key, ids: [other], shares: [] }, name)?.stats[0]?.value).toBe(2);
    // The engine's attack: 5 against Defense 1 destroys the Spider.
    const after = reduce(made.state, { type: "DeclareAttackers", enemyId: enemy, attackerIds: [hero] }, made.ctx);
    expect(after.ok && after.state.cards[enemy]?.zone).toBe("encounterDiscard");
  });
});
