// Rules: rr.player-elimination, rr.replacement-effects, mec108.time-x, rr.printed (data/rules/entries.json); ledger lines 307051:A:2, 307057:A:1, 307057:A:3, 307058:A:1, 307059:A:1, 307059:A:2, 307060:A:2, 307061:A:1, 307097:B:1, 307097:B:3,
// 307098:A:1, 307098:B:2 (docs/scenarios/fell-summer/pies-for-the-party.md, Table). What the table says for Pies for the Party: each seat's Food on its threat dial, the Time dial, the stat a character attacks with,
// what an attack or a choice costs in Food and the words of the questions. Each moment is built with the scene kit's layout; the engine decided every number.
import { describe, expect, it } from "vitest";

import type { Instruction } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { idOf, legalIntents, opened, revealFromTop, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

import { sheetFor } from "../choice/sheets.ts";
import type { PickSheet, SheetNames } from "../choice/sheet-types.ts";
import { piesAsk, piesAttackersNote, piesBranchCaution, piesBranchDetail, piesDials, piesDockWords, piesForeseen, piesHands, piesStrength } from "../readouts/fell-summer/pies.ts";
import { readoutFor } from "../readouts/readout.ts";
import { scenarioDials, seatMarks } from "../readouts/scenario-dials.ts";

const ID = "pies-for-the-party";
const food = (code: string, resources: number, seat = 0) => ({ code, resources, seat });
const table = (layout: Layout) => tableFromLayout(ID, layout, { effects: EFFECTS });
type Made = ReturnType<typeof table>;
const nameIn = (made: Made, state: ScenarioState) => (id: string) => made.cards.get(state.cards[id]?.code ?? "")?.name ?? id;
const names = (made: Made, state: ScenarioState): SheetNames => ({ card: nameIn(made, state), line: () => null });
const losing = (state: ScenarioState): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "piesFoodLossLoses", amount: 1, until: "endOfGame" }] });
const PLAIN = { stats: [], suffix: "", mark: { icon: "damage" as const, value: 0, danger: false } };

describe("the Food on each seat's threat dial (307052:A:2, 307098:B:2)", () => {
  it("says the tokens, warns near at 2 and critical at 1", () => {
    const two = table({ seats: 2, play: [food("307053", 2, 0), food("307055", 1, 1)] });
    const marks = piesHands(two.state, two.ctx);
    expect(marks.map((mark) => [mark.label, mark.short, mark.warn?.level])).toEqual([["P1 · Food 2", "P1 Food 2", "near"], ["P2 · Food 1", "P2 Food 1", "critical"]]);
    expect(marks[1]?.note).toBe("1 Food token on Player 2's Cottage Pies. When the last one is discarded, Player 2 is eliminated.");
    expect(seatMarks(two.state, two.ctx).map((mark) => mark.label)).toEqual(["P1 · Food 2", "P2 · Food 1"]);
  });

  it("does not warn at 5, and warns at any number once stage 2B loses on a discard", () => {
    const made = table({ play: [food("307053", 5)] });
    expect(piesHands(made.state, made.ctx)[0]).toMatchObject({ label: "Food 5" });
    expect(piesHands(made.state, made.ctx)[0]?.warn).toBeUndefined();
    const [mark] = piesHands(losing(made.state), made.ctx);
    expect(mark?.warn?.level).toBe("near");
    expect(mark?.note).toBe("5 Food tokens on your Berry Pies. Any Food token discarded now loses the game.");
  });

  it("is critical in stage 2B at 1 token, and while an attack takes one (307098:B:2)", () => {
    const made = table({ engaged: ["307051"], play: [food("307053", 3)], phase: "Combat" });
    const attacked = { ...losing(made.state), pendingAttack: { enemyId: idOf(made.state, "307051"), seat: 0 } as never };
    expect(piesHands(losing(made.state), made.ctx)[0]?.warn?.level).toBe("near");
    expect(piesHands(attacked, made.ctx)[0]?.warn?.level).toBe("critical");
    const last = table({ play: [food("307053", 1)] });
    expect(piesHands(losing(last.state), last.ctx)[0]?.warn?.level).toBe("critical");
  });

  it("is critical in stage 2B while Hungry Burglar is engaged in the combat phase (307058:A:2)", () => {
    const made = table({ engaged: ["307058"], play: [food("307053", 3)], phase: "Combat" });
    expect(piesHands(losing(made.state), made.ctx)[0]?.warn?.level).toBe("critical");
  });

  it("is critical in stage 2B while a choice asked can take a token (307062:A:1)", () => {
    const { made, state } = revealed({ play: [food("307053", 4)], heroResources: 1, deck: ["treachery"] }, "307062");
    expect(piesHands(losing(state), made.ctx)[0]?.warn?.level).toBe("critical");
  });

  it("is in no other scenario", () => {
    const other = tableFromLayout("the-hunt-for-gollum", {}, { effects: EFFECTS });
    expect(piesHands(other.state, other.ctx)).toEqual([]);
    expect(piesDials(other.state)).toEqual([]);
  });
});

describe("the Time dial of stage 1B (307097:B:1, 307097:B:4)", () => {
  it("counts the time counters, never warns, and says from 2 that stage 2 is near", () => {
    const made = table({ stage: "307097", timeCounters: 5 });
    expect(scenarioDials(made.state, made.ctx, (code) => code)).toMatchObject([{ id: "pies-time", value: 5 }]);
    expect(piesDials(made.state)[0]?.warn).toBeUndefined();
    const one = piesDials(table({ stage: "307097", timeCounters: 1 }).state)[0];
    expect(one?.warn).toBeUndefined();
    expect(one?.note).toContain("Stage 2 is near.");
    expect(piesDials(made.state)[0]?.note).not.toContain("near");
    expect(piesDials(table({ stage: "307098" }).state)).toEqual([]);
  });
});

describe("the stat a character attacks with (307057:A:1, 307058:A:1, 307059:A:1)", () => {
  it.each([
    ["307057", "willpower", "Characters attacking it use Willpower, not Attack."],
    ["307058", "defense", "Characters attacking it use Defense, not Attack."],
    ["307059", "hitPoints", "Characters attacking it use printed hit points, not Attack: damage is not taken off."],
  ])("%s: the sheet says so and the dock counts %s", (code, icon, note) => {
    const made = table({ engaged: [code] });
    const enemy = idOf(made.state, code);
    expect(piesAttackersNote(made.state, made.ctx, enemy)).toBe(note);
    expect(piesStrength(made.state, made.ctx, enemy, 3)).toMatchObject({ icon, value: 3 });
  });

  it("an enemy that asks for Attack says nothing", () => {
    const made = table({ engaged: ["307051"] });
    expect(piesAttackersNote(made.state, made.ctx, idOf(made.state, "307051"))).toBeNull();
  });
});

// The sheet the engine stops at when the card is revealed.
function revealed(layout: Layout, code: string) {
  const made = table(layout);
  const state = revealFromTop(made.state, made.ctx, code, []).state;
  return { made, state, sheet: sheetFor(state, made.ctx, legalIntents(state, made.ctx), names(made, state)) as PickSheet };
}

describe("the attack that costs Food (307051:A:2)", () => {
  const rascals = (resources: number, seats: 1 | 2 = 1) => {
    const made = table({ seats, engaged: ["307051"], play: [food("307053", resources)], phase: "Combat" });
    const state: ScenarioState = { ...made.state, pendingAttack: { enemyId: idOf(made.state, "307051"), seat: 0 } as never };
    return { made, state };
  };

  it("a row says 1 Food in place of the damage, and the dock says whose", () => {
    const { made, state } = rascals(3);
    const row = piesForeseen(state, made.ctx, idOf(state, "dh1"), 2, nameIn(made, state), PLAIN);
    expect(row.suffix).toBe(" · 1 Food instead");
    expect(row.mark).toMatchObject({ value: 0, danger: false });
    expect(row.caution).toBeUndefined();
    expect(piesDockWords(state, made.ctx, idOf(state, "dh1"), 2, nameIn(made, state))).toBe("; you discard 1 token from Berry Pies instead");
  });

  it("the last token arms the row: the game solo, the player two-handed", () => {
    const solo = rascals(1);
    expect(piesForeseen(solo.state, solo.made.ctx, idOf(solo.state, "dh1"), 2, nameIn(solo.made, solo.state), PLAIN).caution).toBe("Tap again: your last Food token is discarded and the game is lost");
    const two = rascals(1, 2);
    expect(piesForeseen(two.state, two.made.ctx, idOf(two.state, "dh1"), 2, nameIn(two.made, two.state), PLAIN).caution).toBe("Tap again: Player 1's last Food token is discarded and Player 1 is eliminated");
  });

  it("the dock says it before a defender or a hero is picked", () => {
    const { made, state } = rascals(3);
    expect(readoutFor(state, made.ctx, null, null, nameIn(made, state))?.result).toBe("Undefended; you discard 1 token from Berry Pies instead");
  });

  it("no damage, or a character of the other player, costs none", () => {
    const { made, state } = rascals(3);
    expect(piesForeseen(state, made.ctx, idOf(state, "dh1"), 0, nameIn(made, state), PLAIN)).toBe(PLAIN);
    expect(piesDockWords(state, made.ctx, idOf(state, "dh1"), 0, nameIn(made, state))).toBeNull();
  });
});

const choiceOf = (cardCode: string): Extract<Instruction, { verb: "Choose" }> => {
  const found = EFFECTS.find((effect) => effect.id === `${cardCode}:shadow:1`)?.instructions[0];
  if (found?.verb !== "Choose") throw new Error("no Choose");
  return found;
};

describe("a choice that discards Food (307057:A:3, 307098:B:2)", () => {
  const caution = (state: ScenarioState, made: Made, id: string) => piesBranchCaution(state, made.ctx, choiceOf("307057"), id, 0);
  const detail = (state: ScenarioState, made: Made) => piesBranchDetail(state, made.ctx, choiceOf("307057"), "food", 0, nameIn(made, state));

  it("warns on the Food row only when it is the last token", () => {
    const three = table({ play: [food("307053", 3)] });
    expect(caution(three.state, three, "food")).toBeNull();
    expect(detail(three.state, three)).toBe("Berry Pies, 3 tokens now.");
    const one = table({ play: [food("307053", 1)] });
    expect(caution(one.state, one, "food")).toBe("Tap again: your last Food token is discarded and the game is lost");
  });

  it("warns that the game is lost in stage 2B, and says Protector takes the token instead", () => {
    const bare = table({ play: [food("307053", 5)] });
    expect(caution(losing(bare.state), bare, "food")).toBe("Tap again: a Food token is discarded and the game is lost");
    const shielded = table({ play: [food("307053", 5)], attached: [{ code: "307061", to: "dh1", encounter: true }] });
    const state = losing(opened(shielded).state);
    expect(caution(state, shielded, "food")).toBeNull();
    expect(detail(state, shielded)).toMatch(/^Protector of the Pies: .* takes 1 damage instead\.$/);
  });

  it("warns on the threat row that would eliminate", () => {
    const high = table({ play: [food("307053", 5)], threat: [45, 0] });
    expect(caution(high.state, high, "threat")).toBe("Tap again: your threat reaches 50 and the game is lost");
  });

  it("East Road Toll's sheet carries the warning on its Food row", () => {
    const { sheet } = revealed({ play: [food("307053", 1)], heroResources: 1, deck: ["treachery"] }, "307062");
    expect(sheet.options.find((option) => option.id === "food")?.caution).toBe("Tap again: your last Food token is discarded and the game is lost");
    expect(sheet.options.find((option) => option.id === "hero")?.caution).toBeUndefined();
  });
});

describe("the questions (307060:A:2, 307061:A:2, 307098:A:1)", () => {
  it("the exchange names the Food each player gets, and the refill tie each player's tokens", () => {
    const two = table({ seats: 2, play: [food("307053", 2, 0), food("307055", 2, 1)] });
    const name = nameIn(two, two.state);
    const exchange = piesAsk(two.state, two.ctx, { verb: "PiesExchangeFood" }, ["none", "pair:0:1"], name);
    expect(exchange?.prompt).toBe("Waymeet Market was explored. Choose whether the two players exchange Food objectives. Tokens move with each card.");
    expect(exchange?.rows?.["pair:0:1"]).toEqual({ label: "Players 1 and 2 exchange", detail: "Player 1 gets Cottage Pies, 2 tokens. Player 2 gets Berry Pies, 2 tokens." });
    const refill = piesAsk(two.state, two.ctx, { verb: "PiesRefillFood", to: 5 }, ["seat:0", "seat:1"], name);
    expect(refill?.prompt).toBe("Both players have 2 Food tokens. Choose who places 1 Food token and reveals an encounter card.");
    expect(refill?.rows?.["seat:1"]).toEqual({ label: "Player 2", detail: "Cottage Pies, 2 tokens" });
  });

  it("alone, the exchange says which card is set aside", () => {
    const solo = table({ play: [food("307053", 3)], setAside: ["307055"] });
    const words = piesAsk(solo.state, solo.ctx, { verb: "PiesExchangeFood" }, ["none", "swap"], nameIn(solo, solo.state));
    expect(words?.rows?.swap?.detail).toBe("Berry Pies is set aside. Its 3 Food tokens move to the new card.");
  });

  it("Protector of the Pies asks for its hero in words of its own", () => {
    const { sheet } = revealed({ play: [food("307053", 5)] }, "307061");
    expect(sheet.note).toMatch(/^Choose 1 hero with the most restricted attachments/);
  });
});
