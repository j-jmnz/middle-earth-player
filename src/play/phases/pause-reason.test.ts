// Rules: none (a table setting). The dock's reason line (pause-reason.ts): at one of the player's pauses it turns the pause off or puts it back, and the dock's words for a run (choice/dock/pause-dock.ts).
import { describe, expect, it } from "vitest";

import { legalIntents, type ScenarioState } from "../../rules/engine/reduce.ts";
import { windowSheet } from "../choice/bar-sheets.ts";
import { offNow, pauseTurn, reasonFor, runWords } from "../choice/dock/pause-dock.ts";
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

describe("the reason line", () => {
  it("says nothing while Pauses are off: every window asks", () => {
    const { game, legal, sheet, point } = scene();
    expect(pauseReason({ game, sheet, legal, settings: { stopsOn: false, stops: [point], alwaysUse: [] }, off: null })).toBeNull();
  });

  it("names the player's pause and offers to turn it off", () => {
    const { game, legal, sheet, point } = scene();
    const reason = pauseReason({ game, sheet, legal, settings: { stopsOn: true, stops: [point], alwaysUse: [] }, off: null });
    expect(reason).toEqual({ mark: "pause", text: "Your pause", control: "off", point });
    expect(reasonFor(reason)).toMatchObject({ mark: "pause", button: { label: "Turn off", testID: "pause-off", arm: false, action: { kind: "pauseOff", point } } });
  });

  it("offers to put back a pause turned off at this window, and at no other", () => {
    const { game, legal, sheet, point } = scene();
    const settings = { stopsOn: true, stops: [], alwaysUse: [] };
    const here = pauseReason({ game, sheet: using(sheet, []), legal, settings, off: { window: windowKey(game), point, word: "Start" } });
    expect(here).toEqual({ mark: "pass", text: "Pause off", control: "back", point });
    expect(reasonFor(here)?.button).toMatchObject({ label: "Put back", testID: "pause-back", action: { kind: "pauseBack", point } });
    const later = pauseReason({ game, sheet: using(sheet, []), legal, settings, off: { window: "9:other:", point, word: "Start" } });
    expect(later).toBeNull();
  });

  it("says nothing at a window that is not a pause, with cards to use or with none", () => {
    const { game, legal, sheet } = scene();
    const settings = { stopsOn: true, stops: [], alwaysUse: [] };
    expect(pauseReason({ game, sheet: using(sheet, []), legal, settings, off: null })).toBeNull();
    expect(pauseReason({ game, sheet: using(sheet, ["a", "b"]), legal, settings, off: null })).toBeNull();
    expect(reasonFor(null)).toBeNull();
  });
});

describe("where a run ends", () => {
  it("offers no run while another seat is still to be asked at this pause, and names that seat for the top bar", () => {
    const { game, point } = scene();
    const pause = { stopsOn: true, stops: [point], alwaysUse: [] };
    expect(runWords(game, pause, pointTitle)).toMatchObject({ button: null, top: "Player 2" });
    // Not a pause here: the run goes on to planning, which always asks.
    expect(runWords(game, { ...pause, stops: [] }, pointTitle)).toMatchObject({ button: "Planning", end: "planning" });
    expect(runWords(game, { ...pause, stopsOn: false }, pointTitle)).toMatchObject({ button: null, top: null });
  });
});

describe("a turn of the reason line's control", () => {
  it("takes the pause off this window and puts it back, and writes nothing when the setting is not as the control read it", () => {
    const { game, point } = scene();
    const on = { stopsOn: true, stops: [point] };
    const turned = pauseTurn(game, on, true, point);
    expect(turned).toEqual({ settings: { stopsOn: true, stops: [] }, off: { window: windowKey(game), point, word: expect.any(String) } });
    const back = pauseTurn(game, { stopsOn: true, stops: [] }, false, point);
    expect(back).toEqual({ settings: on, off: null });
    // Already off, already on, or Pauses off: nothing is written.
    expect(pauseTurn(game, { stopsOn: true, stops: [] }, true, point)).toBeNull();
    expect(pauseTurn(game, on, false, point)).toBeNull();
    expect(pauseTurn(game, { stopsOn: false, stops: [] }, false, point)).toBeNull();
  });

  it("is said to be off only while the setting still has it off", () => {
    const off = { window: "1:x:", point: "x", word: "X" };
    expect(offNow(off, { stopsOn: true, stops: [] })).toBe(off);
    // The player turned the step on again in the Pauses panel, or chose Every step.
    expect(offNow(off, { stopsOn: true, stops: ["x"] })).toBeNull();
    expect(offNow(off, { stopsOn: false, stops: [] })).toBeNull();
    expect(offNow(null, { stopsOn: true, stops: [] })).toBeNull();
  });
});
