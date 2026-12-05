// The Stops layers' store (stops-store.ts): a layer opening tells the table, so the Alt look ends under it (docs/design-system-table.md, Pointer and keys).
import { describe, expect, it, vi } from "vitest";

import { onStopsLayerOpen, stopsAsk, stopsPanel } from "./stops-store.ts";

describe("a Stops layer opening", () => {
  it("calls back when the panel or the question opens, not when either closes, and stops after its removal", () => {
    const fn = vi.fn();
    const off = onStopsLayerOpen(fn);
    stopsPanel.getState().set(true);
    expect(fn).toHaveBeenCalledTimes(1);
    stopsPanel.getState().set(false);
    expect(fn).toHaveBeenCalledTimes(1);
    stopsAsk.getState().set(true);
    expect(fn).toHaveBeenCalledTimes(2);
    stopsAsk.getState().set(false);
    off();
    stopsPanel.getState().set(true);
    expect(fn).toHaveBeenCalledTimes(2);
    stopsPanel.getState().set(false);
  });
});
