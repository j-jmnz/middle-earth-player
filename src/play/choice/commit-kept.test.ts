import { beforeAll, describe, expect, it } from "vitest";

import { expectOk } from "../../rules/core/test-fixture.ts";
import { legalIntents, reduce, startScenario, type ReduceContext, type ScenarioState } from "../../rules/engine/reduce.ts";
import { starterStart, starterWorld } from "../../../test/scenarios/a-shadow-of-the-past/game.ts";

import { actionsSheet, commitSheet, windowSheet } from "./bar-sheets.ts";
import type { Sheet, SheetNames } from "./sheet-types.ts";
import { sheetFor } from "./sheets.ts";
import { choiceFor, type Choice } from "./table-choice.ts";
import { dropOnto, keptAside, openedChoice } from "./commit-limit.ts";
import { readoutFor } from "../readouts/readout.ts";

// Rules: rr.step-3-1 (data/rules/entries.json). The characters picked on the table for the quest commit are the player's
// until the commit is sent: a sheet opened over the window (Actions, List) neither clears them nor keeps a character the
// window no longer offers (issue #410).
let ctx: ReduceContext;
const names: SheetNames = { card: (id) => id, line: () => null };

beforeAll(async () => {
  ctx = (await starterWorld("wisdom-and-wizardry")).ctx;
});

function sheetOf(state: ScenarioState): Sheet {
  const legal = legalIntents(state, ctx);
  return sheetFor(state, ctx, legal, names) ?? windowSheet(state, ctx, legal, names);
}

// The first quest commit window: the opening hand kept and planning passed.
function commitWindow(): ScenarioState {
  let state = expectOk(reduce(startScenario(starterStart("wisdom-and-wizardry", 1), ctx), { type: "Keep" }, ctx)).state;
  for (let step = 0; step < 20 && !(state.mode === "questCommit" && legalIntents(state, ctx).some((intent) => intent.type === "Commit")); step++) {
    state = expectOk(reduce(state, { type: "Pass" }, ctx)).state;
  }
  return state;
}

describe("the quest commit picked on the table", () => {
  it("is kept for the window, starts the commit list and drops a character the window no longer offers", () => {
    const state = commitWindow();
    const window = sheetOf(state);
    if (window.kind !== "window" || !window.commit) throw new Error("no commit window");
    const [first, second] = window.commit.options.map((item) => item.id);
    if (!first || !second) throw new Error("fewer than two characters to commit");
    const held: Choice = { key: window.key, ids: [first, second], shares: [] };
    expect(choiceFor(window, held).ids).toEqual([first, second]);
    // The commit list (List) starts from the characters picked on the table; Actions starts fresh.
    const list = commitSheet(state, ctx, names);
    expect(openedChoice(list, held)).toEqual({ key: list.key, ids: [first, second], shares: [] });
    expect(openedChoice(actionsSheet(state, ctx, legalIntents(state, ctx), names), held)).toBeNull();
    // A character an Action took out of the commit (exhausted, left play) is not sent with it.
    const gone: Choice = { ...held, ids: [first, "not-offered"] };
    expect(choiceFor(window, gone).ids).toEqual([first]);
  });

  it("is the only pick kept aside, and a drop on the quest joins the picks of the open list", () => {
    const state = commitWindow();
    const window = sheetOf(state);
    if (window.kind !== "window" || !window.commit) throw new Error("no commit window");
    const [first, second, third] = window.commit.options.map((item) => item.id);
    if (!first || !second || !third) throw new Error("fewer than three characters to commit");
    const held: Choice = { key: window.key, ids: [first], shares: [] };
    const actions = actionsSheet(state, ctx, legalIntents(state, ctx), names);
    expect(keptAside(window, held)).toBe(held);
    // Any other sheet's pick (a defender, a Response) ends with the sheet opened over it.
    expect(keptAside(actions, { key: actions.key, ids: [first], shares: [] })).toBeNull();
    expect(keptAside(window, { key: "an earlier window", ids: [first], shares: [] })).toBeNull();
    // A drop with the list open starts from the list's picks; with Actions open, from the picks kept aside.
    const list = commitSheet(state, ctx, names);
    expect(dropOnto(window, { sheet: list, kept: held }, { key: list.key, ids: [first, second], shares: [] })).toEqual({ key: window.key, ids: [first, second], shares: [] });
    expect(dropOnto(window, { sheet: actions, kept: held }, null)).toBe(held);
    expect(dropOnto(window, null, held)).toBe(held);
  });
});

describe("the commit list's readout", () => {
  it("counts the characters picked in the list as the window counts them", () => {
    const state = commitWindow();
    const window = sheetOf(state);
    if (window.kind !== "window" || !window.commit) throw new Error("no commit window");
    const ids = window.commit.options.map((item) => item.id).slice(0, 2);
    const list = commitSheet(state, ctx, names);
    const onTable = readoutFor(state, ctx, window, { key: window.key, ids, shares: [] }, names.card);
    const inList = readoutFor(state, ctx, list, { key: list.key, ids, shares: [] }, names.card);
    expect(inList?.stats).toEqual(onTable?.stats);
    expect(inList?.stats).not.toEqual(readoutFor(state, ctx, list, null, names.card)?.stats);
  });
});
