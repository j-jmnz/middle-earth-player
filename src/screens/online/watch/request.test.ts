// The dock of a spectator's table (watch/request.ts): the note, the look at the other seat and Stop watching, and what a press of each does.
import { describe, expect, it, vi } from "vitest";

import { WATCH_STOP_ID, WATCH_VIEW_ID, watchRequest } from "./request";

describe("a spectator's dock", () => {
  it("keeps the dock's line, the note, a view button and Stop watching, and sends no intent", () => {
    const view = vi.fn();
    const stop = vi.fn();
    const request = watchRequest({ title: "Waiting for Aragorn to choose a defender", over: false, viewName: "Gimli", view, stop });
    expect(request.title).toBe("Waiting for Aragorn to choose a defender");
    expect(request.note).toBe("You watch this table. You cannot make a move.");
    expect(request.primary?.label).toBe("View Gimli's area");
    expect(request.secondary.map((button) => [button.label, button.testID])).toEqual([["Stop watching", WATCH_STOP_ID]]);
    request.answer(request.primary!);
    expect(view).toHaveBeenCalledTimes(1);
    request.answer(request.secondary[0]!);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(request.primary?.testID).toBe(WATCH_VIEW_ID);
  });

  it("says the game is over, and has no view button before the other seat has a name", () => {
    const request = watchRequest({ title: null, over: true, viewName: null, view: () => undefined, stop: () => undefined });
    expect(request.title).toBe("The game is over.");
    expect(request.primary).toBeNull();
    expect(request.note).toBeUndefined();
    expect(watchRequest({ title: null, over: false, viewName: null, view: () => undefined, stop: () => undefined }).title).toBe("You watch this table. You cannot make a move.");
  });
});
