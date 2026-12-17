// The card preview offers Use for the cards with an Action now: those of the open action window or the open Actions list, and none while
// the table peeks at the other seat (preview-use.ts; user request, 2026-12-16).
import { beforeAll, describe, expect, it } from "vitest";

import { buildTable, sceneCards } from "../../../../test/harness/scene.ts";
import { actionSheetOf, usableIds } from "./preview-use.ts";
import type { Sheet, TriggerOption } from "../sheet-types.ts";

const option = (cardId: string) => ({ id: `${cardId}:action:1`, label: cardId, effectId: `${cardId}:action:1`, cardId, timing: "Action", text: null, pay: null }) as unknown as TriggerOption;
const window = { kind: "window", key: "w", step: "Planning", title: "Action window", note: null, commit: null, plays: ["hand-card"], triggers: [option("steward")], pass: "Pass", passNote: null, armed: null } as Sheet;
const actions = { kind: "trigger", key: "a", step: "Planning", title: "Actions", sourceId: null, timing: "Action", note: null, hide: null, options: [option("courage")], pass: null } as Sheet;

describe("the cards the preview offers Use for", () => {
  it("are the window's Actions, not the cards it can play", () => {
    expect([...usableIds(window, false)]).toEqual(["steward"]);
  });

  it("are the rows of the Actions list while it is open, and none of a Response window", () => {
    expect([...usableIds(actions, false)]).toEqual(["courage"]);
    expect(usableIds({ ...actions, timing: "Response" } as Sheet, false).size).toBe(0);
  });

  it("are none while the table peeks at the other seat", () => {
    expect(usableIds(window, true).size).toBe(0);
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
