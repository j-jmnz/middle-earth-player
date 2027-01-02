import { beforeAll, describe, expect, it } from "vitest";

import { syncConstants } from "../../rules/interpret/constants.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { updateCard } from "../../rules/core/state.ts";
import { buildTable, begin, FRODO, idsOf, RIDER, sceneCards, send } from "../../../test/harness/scene.ts";

import { highlightKeys } from "../canvas/highlight-of.ts";
import { readoutFor } from "../readouts/readout.ts";
import { notedHeader } from "./dock/words.ts";
import { hideNumbers } from "./sheet-notes.ts";
import { sheetFor } from "./sheets.ts";
import { tap, tappable } from "./table-choice.ts";
import { trayCount, trayTiles } from "./tray-logic.ts";

// Rules: mec109.hide-x, mec109.hide-tests (data/rules/entries.json). The Hide sheet shows the willpower the engine will
// measure, held modifiers included: on stage 141023 each ally of the testing seat adds 1 to the total threat
// (141023:constant:1, printed line 141023:B:2).
let base: Awaited<ReturnType<typeof sceneCards>>;

beforeAll(async () => {
  base = await sceneCards();
});

describe("Hide sheet numbers", () => {
  it("match the Hide test the reducer runs, with stage 141023 and two allies in play", () => {
    const table = buildTable(base, { deck: [RIDER, "f3", "f3", "f3", "f3", "f0"], stage: "141023", allies: [{ code: "ally", seat: 0 }, { code: "ally", seat: 0 }] });
    let run = begin(syncConstants(table.state, table.ctx));
    run = send(run, { type: "Pass" }, table.ctx);
    expect(run.state.window?.kind).toBe("hideCommit");
    run = send(run, { type: "CommitHide", cardIds: [idsOf(table, FRODO)] }, table.ctx);
    expect(run.state.window?.kind).toBe("frameAction");
    const shown = hideNumbers(run.state, table.ctx, undefined);
    run = send(run, { type: "Pass" }, table.ctx);
    const step = run.steps.find((entry) => entry.kind === "hideTest");
    // Frodo's 2 willpower against the discarded threat plus 1 for each of the two allies.
    expect(step?.kind === "hideTest" ? [step.willpower, step.threat] : null).toEqual([2, shown?.threat]);
    expect(shown?.willpower).toBe(2);
    // Hide 2 discards two cards of threat 3: 6, plus 2 for the allies.
    expect(shown?.threat).toBe(8);
  });
});

// rr.action: an Action can be used in any action window, so an event in hand is played inside a Hide test too (Frodo's Intuition, 141012, costs 2 of Frodo's sphere).
describe("The action window inside a Hide test plays cards from the hand", () => {
  const INTUITION = "141012";
  const names = { card: (id: string) => id, line: (id: string) => `Line ${id}` };
  const inTest = (resources: number) => {
    const table = buildTable(base, { deck: [RIDER, "f3", "f3", "f3", "f3", "f0"], hand: [{ code: INTUITION, seat: 0 }] });
    let run = begin(syncConstants(updateCard(table.state, idsOf(table, FRODO), { resources }), table.ctx));
    // The card in hand holds the action windows before the reveal open.
    while (run.state.window?.kind !== "hideCommit") run = send(run, { type: "Pass" }, table.ctx);
    run = send(run, { type: "CommitHide", cardIds: [idsOf(table, FRODO)] }, table.ctx);
    const legal = legalIntents(run.state, table.ctx);
    const sheet = sheetFor(run.state, table.ctx, legal, names);
    if (sheet?.kind !== "trigger") throw new Error("no test window");
    return { event: idsOf(table, INTUITION), sheet, at: { game: run.state, ctx: table.ctx, legal, names } };
  };

  it("lights an event the pools can pay for, lists it, and a tap asks for its payment", () => {
    const { event, sheet, at } = inTest(2);
    expect(tappable(sheet).has(event)).toBe(true);
    const keys = highlightKeys({ game: at.game, seat: 0, sheet, choice: { key: sheet.key, ids: [], shares: [] }, panel: false });
    expect(keys.glow.split(",")).toContain(event);
    // An action window veils nothing: the committed characters stay readable.
    expect(keys.dim).toBe(false);
    const row = trayTiles(sheet).find((tile) => tile.id === event);
    expect(row?.label).toMatch(/ · Play$/);
    expect(row?.detail).toBe("Line 141012:A:1");
    expect(sheet.note).toBe(`${sheet.howTo} Hide 2: willpower 2 against threat 6.`);
    expect(sheet.howTo).toBe("Tap a glowing card to use it.");
    expect(sheet.readerNote).toContain("can be played");
    expect(notedHeader({ note: sheet.note }, sheet, { readerMode: false, howTo: false }).note).toBe("Hide 2: willpower 2 against threat 6.");
    expect(trayCount(sheet, { key: sheet.key, ids: [], shares: [] })).toBe(`Action · pick 1 of ${trayTiles(sheet).length}`);
    const opened = tap(sheet, null, event, at);
    expect(opened).toMatchObject({ kind: "open", sheet: { kind: "distribute", purpose: { kind: "play", cardId: event } } });
    // The payment keeps the numbers of the test it pays for.
    const pay = opened.kind === "open" ? opened.sheet : null;
    expect(readoutFor(at.game, at.ctx, pay, null, names.card)).toMatchObject({ kind: "hide", result: "Hide 2: failed if nothing changes" });
  });

  it("leaves an event that costs too much dark", () => {
    const { event, sheet, at } = inTest(1);
    expect(sheet.unpaid).toEqual([event]);
    expect(tappable(sheet).has(event)).toBe(false);
    expect(tap(sheet, null, event, at).kind).toBe("none");
    expect(sheet.howTo).toBeNull();
  });
});
