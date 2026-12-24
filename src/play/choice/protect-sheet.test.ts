// Rules: rr.engaged, rr.the-word-choose (data/rules/entries.json); ledger line 01034:A:1. What the tray asks when Feint is played on an enemy considered engaged with both players: the players by name, and the enemy they are protected from.
import { expect, it } from "vitest";

import { legalIntents } from "../../rules/engine/legal.ts";
import { idOf, opened, send, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { sheetFor } from "./sheets.ts";

const FEINT = "01034";
const BANE = "04150";

it("01034:A:1 asks which player Durin's Bane cannot attack, and offers each player by name", () => {
  const made = tableFromLayout("shadow-and-flame", { seats: 2, phase: "Combat", threat: [4, 6], staging: [BANE], hand: [{ code: FEINT, seat: 0 }], heroResources: 3, deck: ["f0", "f0", "f0"] }, { extra: [FEINT] });
  const run = opened(made);
  const state = send(run, { type: "PlayCard", cardId: idOf(run.state, FEINT), payments: [{ heroId: made.hero, amount: 1 }] }, made.ctx).state;
  const sheet = sheetFor(state, made.ctx, legalIntents(state, made.ctx), { card: (id) => made.cards.get(state.cards[id]?.code ?? "")?.name ?? id, line: (id) => id });
  if (sheet?.kind !== "pick") throw new Error(`no pick sheet: ${sheet?.kind}`);
  expect(sheet.note).toContain("Choose the player Durin's Bane cannot attack.");
  expect(sheet.options.map((option) => option.label)).toEqual(["Player 1", "Player 2"]);
});
