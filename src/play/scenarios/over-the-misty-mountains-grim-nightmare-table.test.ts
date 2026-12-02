// Rules: hob.bilbo-baggins-ohauh, rr.the-word-choose, rr.cost, rr.cannot (data/rules/entries.json); ledger lines 905601:A:2, 905604:A:1, 905606:A:2, 905607:A:1.
// What the table says on the Nightmare deck's choices of Over the Misty Mountains Grim: the choice of X on stage 3B under the setup card's limit, the discards of Lightning Splinters, the Prowler's discard and the location Dark Passages makes active.
// The engine decided each number and each option; nothing here changes one.
import { describe, expect, it } from "vitest";

import { updateCard, type ScenarioState } from "../../rules/core/state.ts";
import { spawn } from "../../rules/core/zones.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { settle } from "../../rules/engine/machine.ts";
import { pushCardEffects } from "../../rules/interpret/effect-frames.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import { idOf, legalIntents, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

import { sheetFor } from "../choice/sheets.ts";
import type { PickSheet, SheetNames } from "../choice/sheet-types.ts";

const ID = "over-the-misty-mountains-grim";
const names = (state: ScenarioState): SheetNames => ({ card: (id) => state.cards[id]?.code ?? id, line: (line) => `line ${line}` });

// The sheet of the choice a card's records of `timing` open, on a Nightmare table (the setup card beside the quest deck) where the card is in the staging area.
function sheetOf(code: string, timing: "whenRevealed" | "forced", seats: 1 | 2, layout: Layout = {}): PickSheet | null {
  const made = tableFromLayout(ID, { nightmare: "905601", stage: "131027", seats, phase: "Quest", ...layout });
  const steps: EngineStep[] = [];
  const spawned = spawn(made.state, code, { zone: "staging" });
  const effects = made.ctx.effects.filter((effect) => effect.cardCode === code && effect.timing === timing);
  const pushed = pushCardEffects(spawned.state, timing === "whenRevealed" ? "whenRevealed" : "forced", spawned.id, spawned.state.firstPlayer, false, effects, made.ctx, steps);
  const open = settle({ ...pushed, window: null, mode: "stopped" as const }, made.ctx, steps);
  expect(open.window?.kind).toBe("choose");
  return sheetFor(open, made.ctx, legalIntents(open, made.ctx), names(open)) as PickSheet | null;
}

// The stage 3B reveal with Bilbo Baggins holding `resources`, on a Nightmare table.
function xSheet(resources: number, seats: 1 | 2): PickSheet | null {
  const made = tableFromLayout(ID, { nightmare: "905601", stage: "131028", seats, setAside: ["131063", "131058", "131058", "131058", "131058", "131058"] });
  const spawned = spawn(made.state, "131001", { zone: "heroes", seat: 0 });
  const state = syncConstants(updateCard(spawned.state, spawned.id, { resources }), made.ctx);
  const steps: EngineStep[] = [];
  const effects = made.ctx.effects.filter((effect) => effect.cardCode === "131028" && effect.timing === "whenRevealed");
  const pushed = pushCardEffects(state, "whenRevealed", idOf(state, "131028"), state.firstPlayer, false, effects, made.ctx, steps);
  const open = settle({ ...pushed, window: null, mode: "stopped" as const }, made.ctx, steps);
  expect(open.window?.kind).toBe("choose");
  return sheetFor(open, made.ctx, legalIntents(open, made.ctx), names(open)) as PickSheet | null;
}

describe("the choice of X on stage 3B under the Nightmare setup card (905601:A:2)", () => {
  it("905601:A:2 says X is no more than the number of players, and offers no number above it", () => {
    const one = xSheet(5, 1);
    expect(one?.note).toBe("Choose X, from 0 to 5, the resources in Bilbo Baggins' pool, and no more than 1, the number of players. Bilbo spends X of them. line 131028:B:2");
    expect(one?.options?.map((option) => option.label)).toEqual(["Spend 0: reveal 3 cards", "Spend 1: reveal 2 cards"]);
    const two = xSheet(5, 2);
    expect(two?.options?.map((option) => option.label)).toEqual(["Spend 0: reveal 6 cards", "Spend 1: reveal 5 cards", "Spend 2: reveal 4 cards"]);
  });
});

describe("the Nightmare choices name their owner and the full effect", () => {
  it("905604:A:1 Lightning Splinters: each of the 3 discards is a card of the player's hand", () => {
    expect(sheetOf("905604", "whenRevealed", 2, { hand: ["c1", "c2", "c3"] })?.note).toContain("choose a card in your hand to discard, 3 in all. Its printed cost adds to the damage you assign.");
  });

  it("905606:A:2 Goblin Prowler says it engaged you and that you discard a character you control", () => {
    expect(sheetOf("905606", "forced", 1)?.note).toContain("it engaged you. Choose a character you control to discard.");
  });

  it("905607:A:1 Dark Passages says the location becomes an active location beside the current one and stays in the staging area when two are active", () => {
    const sheet = sheetOf("905607", "whenRevealed", 1, { staging: ["place", "131065"], active: "905602" });
    expect(sheet?.note).toContain("choose a location in the staging area, not Dark Passages, to make an active location beside the current one. With 2 active already, it stays in the staging area.");
  });
});
