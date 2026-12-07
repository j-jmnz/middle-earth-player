// Rules: none (a table setting). The dock's reason line (pause-reason.ts): why the table asks at a step window while Pauses are on, and the dock's words for a run (choice/dock/pause-dock.ts).
import { describe, expect, it } from "vitest";

import { legalIntents, type ScenarioState } from "../../rules/engine/reduce.ts";
import { windowSheet } from "../choice/bar-sheets.ts";
import { reasonFor, runWords } from "../choice/dock/pause-dock.ts";
import type { Sheet, SheetNames } from "../choice/sheet-types.ts";
import { sheetFor } from "../choice/sheets.ts";
import { twoHanded } from "../store/seat-fixture.ts";

import { pauseReason } from "./pause-reason.ts";
import { pointTitle, windowPoint } from "./rail.ts";
import { windowKey } from "./stops.ts";

const names: SheetNames = { card: (id) => id, line: () => null };

// The resource phase's action window, seat 0 to act.
function scene() {
  const { state, ctx } = twoHanded();
  const game: ScenarioState = { ...state, phase: "Resource", mode: "resourceActions", window: { kind: "pass" }, activeSeat: 0, passed: [] };
  const legal = legalIntents(game, ctx);
  const sheet = sheetFor(game, ctx, legal, names) ?? windowSheet(game, ctx, legal, names);
  const point = windowPoint(game)?.id ?? "";
  return { game, legal, sheet, point };
}

// The same window with nothing to use, or with these cards usable.
const using = (sheet: Sheet, ids: readonly string[]): Sheet => (sheet.kind === "window" ? { ...sheet, plays: [...ids], triggers: [] } : sheet);

describe("why the table asks at a window", () => {
  it("says nothing while Pauses are off: every window asks", () => {
    const { game, legal, sheet, point } = scene();
    expect(pauseReason({ game, sheet, legal, settings: { stopsOn: false, stops: [point], alwaysUse: [] }, off: null, nameOf: (id) => id })).toBeNull();
  });

  it("names the player's pause and offers to turn it off", () => {
    const { game, legal, sheet, point } = scene();
    const reason = pauseReason({ game, sheet, legal, settings: { stopsOn: true, stops: [point], alwaysUse: [] }, off: null, nameOf: (id) => id });
    expect(reason).toEqual({ mark: "pause", text: "You pause here", control: "off", point });
    expect(reasonFor(reason)).toMatchObject({ mark: "pause", button: { label: "Turn off", testID: "pause-off", arm: false, action: { kind: "pauseOff", point } } });
  });

  it("offers to put back a pause turned off at this window, and at no other", () => {
    const { game, legal, sheet, point } = scene();
    const settings = { stopsOn: true, stops: [], alwaysUse: [] };
    const here = pauseReason({ game, sheet: using(sheet, []), legal, settings, off: { window: windowKey(game), point, word: "Start" }, nameOf: (id) => id });
    expect(here).toEqual({ mark: "pass", text: "Pause off here", control: "back", point });
    expect(reasonFor(here)?.button).toMatchObject({ label: "Put back", testID: "pause-back", action: { kind: "pauseBack", point } });
    const later = pauseReason({ game, sheet: using(sheet, []), legal, settings, off: { window: "9:other:", point, word: "Start" }, nameOf: (id) => id });
    expect(later?.control).toBeNull();
  });

  it("says a window is not a pause, and names what can be used there", () => {
    const { game, legal, sheet, point } = scene();
    const settings = { stopsOn: true, stops: [], alwaysUse: [] };
    const at = (ids: readonly string[]) => pauseReason({ game, sheet: using(sheet, ids), legal, settings, off: null, nameOf: (id) => `Card ${id}` });
    expect(at([])).toEqual({ mark: "pass", text: "Not a pause: pass to go on", control: null, point });
    expect(at(["a"])?.text).toBe("Not a pause: Card a can be used here");
    expect(at(["a", "b", "a"])?.text).toBe("Not a pause: 2 cards can be used here");
    expect(reasonFor(at([]))?.button).toBeNull();
  });
});

describe("where a run ends", () => {
  it("names the other seat while it is still to be asked at this pause, and the next pause otherwise", () => {
    const { game, point } = scene();
    const pause = { stopsOn: true, stops: [point], alwaysUse: [] };
    expect(runWords(game, pause, pointTitle)).toEqual({ button: "Player 2", top: "Player 2", end: "Player 2" });
    // Not a pause here: the run goes on to planning, which always asks.
    expect(runWords(game, { ...pause, stops: [] }, pointTitle)).toMatchObject({ end: "planning" });
    expect(runWords(game, { ...pause, stopsOn: false }, pointTitle)).toMatchObject({ button: null, top: null });
  });
});
