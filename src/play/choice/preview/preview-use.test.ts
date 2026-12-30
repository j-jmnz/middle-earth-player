// The card preview offers Use for the cards with an Action now: those of the open action window or the open Actions list, the other
// seat's cards the acting seat may use included, which a peek shows, and none on a device that only watches (preview-use.ts; user request, 2026-12-16).
import { beforeAll, describe, expect, it } from "vitest";

import { buildTable, sceneCards } from "../../../../test/harness/scene.ts";
import { idOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { expectOk } from "../../../rules/core/test-fixture.ts";
import { legalIntents, reduce } from "../../../rules/engine/reduce.ts";
import { windowSheet } from "../bar-sheets.ts";
import { actionSheetOf, offersUse, usableIds } from "./preview-use.ts";
import type { Sheet, TriggerOption } from "../sheet-types.ts";

const option = (cardId: string) => ({ id: `${cardId}:action:1`, label: cardId, effectId: `${cardId}:action:1`, cardId, timing: "Action", text: null, pay: null }) as unknown as TriggerOption;
const window = { kind: "window", key: "w", step: "Planning", title: "Action window", note: null, commit: null, unpaid: [], plays: ["hand-card"], triggers: [option("steward")], pass: "Pass", passNote: null, armed: null } as Sheet;
const actions = { kind: "trigger", key: "a", step: "Planning", title: "Actions", sourceId: null, timing: "Action", note: null, hide: null, options: [option("courage")], pass: null } as Sheet;

describe("the cards the preview offers Use for", () => {
  it("are the window's Actions, not the cards it can play", () => {
    expect([...usableIds(window, false)]).toEqual(["steward"]);
  });

  it("are the rows of the Actions list while it is open, and none of a Response window", () => {
    expect([...usableIds(actions, false)]).toEqual(["courage"]);
    expect(usableIds({ ...actions, timing: "Response" } as Sheet, false).size).toBe(0);
  });

  it("are offered through a peek at the other seat, and never on a device that only watches", () => {
    expect(offersUse({ viewedSeat: 1, watching: false })).toBe(true);
    expect(offersUse({ viewedSeat: null, watching: true })).toBe(false);
    expect(offersUse({ viewedSeat: 0, watching: true })).toBe(false);
    expect(usableIds(window, true).size).toBe(0);
  });

  // Issue #623. Éowyn's Action "may be triggered by each player once each round" (01007:A:1): Player 2 uses it on Player 1's Éowyn.
  // Her card is in Player 1's area, which Player 2 sees only by a peek, where a tap opens the preview alone, so the preview offers Use.
  it("hold the other seat's card whose Action the acting seat may use", () => {
    const made = tableFromLayout("passage-through-mirkwood", { seats: 2, phase: "Quest", heroes: ["01007"], hand: ["01034"] }, { extra: ["01007", "01034"] });
    const eowyn = idOf(made.state, "01007");
    const passed = expectOk(reduce(made.state, { type: "Pass" }, made.ctx)).state;
    expect(passed.activeSeat).toBe(1);
    const names = { card: (id: string) => id, line: () => null };
    const sheet = windowSheet(passed, made.ctx, legalIntents(passed, made.ctx), names);
    expect(usableIds(sheet, false).has(eowyn)).toBe(true);
    const opened = actionSheetOf(sheet, passed, names, eowyn);
    expect(opened?.kind === "trigger" ? opened.options.map((item) => item.effectId) : []).toEqual(["01007:action:1"]);
  });
});

describe("what a Use opens", () => {
  let base: Awaited<ReturnType<typeof sceneCards>>;
  beforeAll(async () => {
    base = await sceneCards();
  });
  const names = { card: (id: string) => id } as never;

  // In the quest commit a tap on a ready character commits it before its Action is reached (table-choice.ts, tap): Use opens the Action.
  it("is the card's Action sheet in the commit window, never the commit", () => {
    const game = buildTable(base).state;
    const commit = { kind: "multi", options: [{ id: "steward", label: "steward" }] } as never;
    const sheet = { ...window, commit } as Sheet;
    const opened = actionSheetOf(sheet, game, names, "steward");
    expect(opened?.kind).toBe("trigger");
    expect(opened?.kind === "trigger" ? opened.options.map((item) => item.cardId) : []).toEqual(["steward"]);
  });

  it("is nothing in the Actions list, where the row's own pick answers it", () => {
    expect(actionSheetOf(actions, buildTable(base).state, names, "courage")).toBeNull();
  });
});
