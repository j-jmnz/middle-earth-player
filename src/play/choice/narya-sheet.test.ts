// Rules: rr.the-word-choose (data/rules/entries.json). What the table asks when Narya (11015:A:3, "choose and ready up to 2 allies") is used: one
// choice of up to 2 allies, where the second ally glows right after the first and Done stops after one. The sheets are the ones the table draws.
import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { updateCard } from "../../rules/core/state.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { begin, idsOf, type Run } from "../../../test/harness/scene.ts";
import { playerTableFor, sendUnledgered } from "../../../test/harness/player-table.ts";

import { sheetFor } from "./sheets.ts";

const CIRDAN = "11001";
const NARYA = "11015";
// Veteran Axehand, Lórien Guide and Snowbourn Scout: three allies, exhausted.
const ALLIES = ["01028", "01044", "01016"];

let base: Awaited<ReturnType<typeof starterBase>>;
const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  base = { ...starter, cards: new Map([...starter.cards, ...(await loadPrinted([CIRDAN, NARYA, ...ALLIES]))]) };
});

describe("Narya (11015:A:3)", () => {
  it("asks for up to 2 allies in one choice and offers the second ally right after the first", () => {
    const start = table(EFFECTS, { heroes: [{ code: CIRDAN, seat: 0 }], attached: [{ code: NARYA, host: CIRDAN }], allies: ALLIES.map((code) => ({ code, seat: 0 })) });
    const allies = ALLIES.map((code) => idsOf(start, code));
    const state = allies.reduce((acc, id) => updateCard(acc, id, { exhausted: true }), start.state);
    const names = { card: (id: string) => start.ctx.cards.get(state.cards[id]?.code ?? "")?.name ?? id, line: () => null };
    const sheetOf = (run: Run) => sheetFor(run.state, start.ctx, legalIntents(run.state, start.ctx), names as never);
    const [first = "", second = "", third = ""] = allies;

    const used = sendUnledgered(begin(state), { type: "Trigger", cardId: idsOf(start, NARYA), effectId: "11015:action:1" }, start.ctx);
    expect(sheetOf(used)).toMatchObject({ kind: "pick", note: expect.stringContaining("Choose up to 2 allies") });
    const picked = sendUnledgered(used, { type: "Choose", optionId: first }, start.ctx);
    const sheet = sheetOf(picked);
    expect(sheet?.kind === "pick" ? sheet.options.map((option) => option.id) : []).toEqual([second, third, "done"]);
    const done = sendUnledgered(picked, { type: "Choose", optionId: second }, start.ctx);
    expect([first, second, third].map((id) => done.state.cards[id]?.exhausted)).toEqual([false, false, true]);
  });
});
