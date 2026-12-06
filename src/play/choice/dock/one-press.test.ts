// The Confirming choices setting's One tap (one-press.ts): the plain answers send on the first press, every answer that names a loss still arms.
import { beforeAll, describe, expect, it } from "vitest";

import { legalIntents } from "../../../rules/engine/reduce.ts";
import { starterBase } from "../../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { begin, buildTable, idsOf, send } from "../../../../test/harness/scene.ts";
import { CONFIRM_TIME_OPTIONS, parseSettings, type ConfirmTimeOption } from "../../../ui/table-settings.ts";

import { windowSheet } from "../bar-sheets.ts";
import type { SheetNames } from "../sheet-types.ts";
import { sheetFor } from "../sheets.ts";
import { dockFor, startChoice, type DockButton } from "../table-choice.ts";
import { armMs } from "./armed-room.ts";
import { armsFirst, withConfirmTime } from "./one-press.ts";

const names: SheetNames = { card: (id) => id, line: () => null };
const button = (arm: boolean, plain?: true): Pick<DockButton, "arm" | "plain"> => ({ arm, ...(plain ? { plain } : {}) });

describe("armsFirst", () => {
  // [what the button is, arm, plain, then what each setting does]
  const rows: [string, boolean, true | undefined, Record<ConfirmTimeOption, boolean>][] = [
    ["a plain answer (Pass, Done, Keep)", true, true, { standard: true, long: true, none: true, once: false }],
    ["an answer that names a loss (caution, Leave undefended, a Response's Pass, Always use)", true, undefined, { standard: true, long: true, none: true, once: true }],
    ["a confirm of a pick", false, undefined, { standard: false, long: false, none: false, once: false }],
  ];
  it.each(rows)("%s", (_name, arm, plain, expected) => {
    for (const option of CONFIRM_TIME_OPTIONS) expect(armsFirst(button(arm, plain), option), option).toBe(expected[option]);
  });

  it("keeps the second press of an answer that still arms free of a time limit", () => {
    expect(armMs("once", false)).toBeNull();
    expect(armMs("once", true)).toBeNull();
  });

  it("reads old saves unchanged and accepts the new value", () => {
    expect(parseSettings({ confirmTime: "long" }).confirmTime).toBe("long");
    expect(parseSettings({ confirmTime: "once" }).confirmTime).toBe("once");
    expect(parseSettings({}).confirmTime).toBe("standard");
    expect(parseSettings({ confirmTime: "twice" }).confirmTime).toBe("standard");
  });
});

describe("withConfirmTime on the docks of real moments", () => {
  let base: Awaited<ReturnType<typeof starterBase>>;
  beforeAll(async () => {
    base = await starterBase();
  });

  it("sends the planning pass and a quest commit of no one on the first press, and leaves a Response's Pass armed", () => {
    const tab = buildTable(base, { ring: "none", start: "planning", heroes: [{ code: "01001", seat: 0 }, { code: "01002", seat: 0 }] });
    const ask = (state: typeof tab.state) => {
      const legal = legalIntents(state, tab.ctx);
      const sheet = windowSheet(state, tab.ctx, legal, names);
      return withConfirmTime(dockFor(sheet, startChoice(sheet), { game: state, ctx: tab.ctx, legal, names }, { overlay: false, passLegal: true, surface: "table" }), "once");
    };
    const planning = ask(tab.state);
    expect(planning.primary?.testID).toBe("table-pass");
    expect(planning.primary?.arm).toBe(false);
    const quest = buildTable(base, { ring: "none", start: "quest", heroes: [{ code: "01001", seat: 0 }, { code: "01002", seat: 0 }] });
    expect(ask(quest.state).primary?.arm).toBe(false);
    // Under every other setting the same button arms.
    const legal = legalIntents(tab.state, tab.ctx);
    const sheet = windowSheet(tab.state, tab.ctx, legal, names);
    const standard = withConfirmTime(dockFor(sheet, startChoice(sheet), { game: tab.state, ctx: tab.ctx, legal, names }, { overlay: false, passLegal: true, surface: "table" }), "standard");
    expect(standard.primary?.arm).toBe(true);
  });

  it("keeps the Pass of a Response window armed, with Use sent on one press", () => {
    const tab = buildTable(base, { ring: "none", start: "quest", heroes: [{ code: "01002", seat: 0 }] });
    const run = send(begin(tab.state), { type: "Commit", cardIds: [idsOf(tab, "01002")] }, tab.ctx);
    const legal = legalIntents(run.state, tab.ctx);
    const sheet = sheetFor(run.state, tab.ctx, legal, names);
    if (sheet?.kind !== "trigger") throw new Error("expected the Response window");
    const dock = withConfirmTime(dockFor(sheet, startChoice(sheet), { game: run.state, ctx: tab.ctx, legal, names }, { overlay: false, passLegal: false, surface: "table", free: new Set([sheet.options[0]?.effectId ?? ""]) }), "once");
    expect([dock.primary?.label, dock.primary?.arm]).toEqual(["Use", false]);
    expect(dock.secondary.map((item) => [item.label, item.arm])).toEqual([["Pass", true], ["Always use", true]]);
  });
});
