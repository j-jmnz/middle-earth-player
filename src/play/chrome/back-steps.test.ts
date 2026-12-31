import { afterEach, describe, expect, it, vi } from "vitest";

import { playLayers, runBackStep } from "./back-steps.ts";
import { onScrubCancel, scrubMoved, scrubOpen } from "../canvas/scrub-open.ts";
import { closeOtherWindow, toggleOtherWindow } from "./other-player/window-store.ts";
import { twoHanded } from "../store/seat-fixture.ts";
import { createTableStore } from "../store/store.ts";

// The Back steps the play layer carries out itself, in the order back.ts picks them: spotlight, scrub, peek.
const { state, ctx } = twoHanded();

afterEach(() => {
  onScrubCancel(null);
  scrubMoved(-1, false);
  closeOtherWindow();
});

describe("runBackStep", () => {
  it("ends a peek, cancels a scrub and skips a spotlight, and leaves every other step to the screen", () => {
    const store = createTableStore({ ctx, game: state });
    store.getState().peek(1);
    expect(runBackStep("closeMenu", store)).toBe(false);
    expect(runBackStep("leave", store)).toBe(false);
    expect(store.getState().viewedSeat).toBe(1);
    expect(runBackStep("endPeek", store)).toBe(true);
    expect(store.getState().viewedSeat).toBeNull();
    const cancel = vi.fn();
    onScrubCancel(cancel);
    expect(runBackStep("cancelScrub", store)).toBe(true);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(runBackStep("skipSpotlight", store)).toBe(true);
  });
});

describe("playLayers", () => {
  it("reports a peek, a scrub and a spotlight as they are", () => {
    const store = createTableStore({ ctx, game: state });
    expect(playLayers(store)).toEqual({ spotlightOpen: false, scrubOpen: false, peekOpen: false, windowOpen: false });
    store.getState().peek(1);
    scrubMoved(0, true, true);
    expect(scrubOpen()).toBe(true);
    expect(playLayers(store)).toEqual({ spotlightOpen: false, scrubOpen: true, peekOpen: true, windowOpen: false });
  });

  it("reports the other player's window while it is drawn, and closes it", () => {
    const store = createTableStore({ ctx, game: state });
    toggleOtherWindow(store, null);
    expect(playLayers(store).windowOpen).toBe(true);
    store.getState().peek(1);
    expect(playLayers(store).windowOpen).toBe(false);
    // The icon ends the peek and shows the window, which a peek only hides.
    toggleOtherWindow(store, null);
    expect(store.getState().viewedSeat).toBeNull();
    expect(playLayers(store).windowOpen).toBe(true);
    expect(runBackStep("closeWindow", store)).toBe(true);
    expect(playLayers(store).windowOpen).toBe(false);
  });
});
