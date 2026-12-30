import { describe, expect, it } from "vitest";

import { backStep, undoAllowed, type BackLayers } from "./back.ts";

const none: BackLayers = { spotlightOpen: false, scrubOpen: false, peekOpen: false, menuOpen: false, moreOpen: false, linesOpen: false, previewOpen: false, readingOpen: false, overlayOpen: false, panelOpen: false, windowOpen: false };
const all: BackLayers = { spotlightOpen: false, scrubOpen: false, peekOpen: false, menuOpen: true, moreOpen: true, linesOpen: false, previewOpen: true, readingOpen: true, overlayOpen: true, panelOpen: true, windowOpen: true };

describe("hardware Back on the table", () => {
  it("cancels an open hand scrub after skipping a spotlight and before any layer", () => {
    expect(backStep({ ...all, scrubOpen: true })).toBe("cancelScrub");
    expect(backStep({ ...none, scrubOpen: true })).toBe("cancelScrub");
    expect(backStep({ ...all, scrubOpen: true, spotlightOpen: true })).toBe("skipSpotlight");
    expect(backStep({ ...all, scrubOpen: false })).toBe("closeMenu");
  });

  it("ends a peek at the other seat third: after a spotlight and a hand scrub, before every other layer", () => {
    expect(backStep({ ...none, peekOpen: true })).toBe("endPeek");
    expect(backStep({ ...all, peekOpen: true })).toBe("endPeek");
    expect(backStep({ ...all, peekOpen: true, scrubOpen: true })).toBe("cancelScrub");
    expect(backStep({ ...all, peekOpen: true, spotlightOpen: true })).toBe("skipSpotlight");
    expect(backStep({ ...all, peekOpen: true, scrubOpen: true, spotlightOpen: true })).toBe("skipSpotlight");
    // Ending the peek is one press: the next one peels the layers under it.
    expect(backStep({ ...all, peekOpen: false })).toBe("closeMenu");
    expect(backStep({ ...none, peekOpen: true, panelOpen: true, previewOpen: true })).toBe("endPeek");
    expect(backStep({ ...none, panelOpen: true })).toBe("foldPanel");
  });

  it("skips a combat spotlight that is playing before it peels any layer, then goes on as before", () => {
    expect(backStep({ ...all, spotlightOpen: true })).toBe("skipSpotlight");
    expect(backStep({ ...none, spotlightOpen: true })).toBe("skipSpotlight");
    expect(backStep({ ...all, spotlightOpen: false })).toBe("closeMenu");
    expect(backStep(none)).toBe("leave");
  });

  it("closes the table menu before anything else, even a card preview", () => {
    expect(backStep(all)).toBe("closeMenu");
    expect(backStep({ ...none, menuOpen: true })).toBe("closeMenu");
    expect(backStep({ ...all, menuOpen: false, moreOpen: false })).toBe("closePreview");
  });

  it("closes the dock's More popover the way it closes the menu: before the preview, the reading layer, the sheet and the tray", () => {
    expect(backStep({ ...all, menuOpen: false })).toBe("closeMore");
    expect(backStep({ ...none, moreOpen: true, panelOpen: true })).toBe("closeMore");
    expect(backStep({ ...none, moreOpen: true, linesOpen: true, previewOpen: true, readingOpen: true, overlayOpen: true })).toBe("closeMore");
    expect(backStep({ ...all, menuOpen: false, moreOpen: false })).toBe("closePreview");
  });

  it("closes the dock's \"i\" popover next to the More popover: before the preview, the reading layer, the sheet and the tray, after the menu", () => {
    expect(backStep({ ...none, linesOpen: true, panelOpen: true })).toBe("closeLines");
    expect(backStep({ ...none, linesOpen: true, previewOpen: true, readingOpen: true, overlayOpen: true })).toBe("closeLines");
    expect(backStep({ ...none, linesOpen: true, menuOpen: true })).toBe("closeMenu");
    expect(backStep({ ...all, menuOpen: false })).toBe("closeMore");
  });

  it("closes the reading layer (the Pauses panel and the other panels included) after the preview and before anything under it", () => {
    expect(backStep({ ...all, menuOpen: false, moreOpen: false, linesOpen: false, previewOpen: false })).toBe("closeReading");
    expect(backStep({ ...none, readingOpen: true, panelOpen: true })).toBe("closeReading");
  });

  it("then puts back a sheet opened from the table, then folds the tray, then leaves", () => {
    expect(backStep({ ...none, overlayOpen: true, panelOpen: true })).toBe("closeOverlay");
    expect(backStep({ ...none, panelOpen: true })).toBe("foldPanel");
    expect(backStep(none)).toBe("leave");
  });

  it("closes the other player's window last, before it leaves", () => {
    expect(backStep({ ...none, windowOpen: true, panelOpen: true })).toBe("foldPanel");
    expect(backStep({ ...none, windowOpen: true, peekOpen: true })).toBe("endPeek");
    expect(backStep({ ...none, windowOpen: true })).toBe("closeWindow");
  });
});

describe("Undo by a hardware keyboard's Z", () => {
  const none: BackLayers = { spotlightOpen: false, scrubOpen: false, peekOpen: false, menuOpen: false, moreOpen: false, linesOpen: false, previewOpen: false, readingOpen: false, overlayOpen: false, panelOpen: false, windowOpen: false };

  it("runs with nothing over the table, with the tray open or a peek showing", () => {
    expect(undoAllowed(none)).toBe(true);
    expect(undoAllowed({ ...none, panelOpen: true })).toBe(true);
    expect(undoAllowed({ ...none, peekOpen: true })).toBe(true);
    expect(undoAllowed({ ...none, windowOpen: true })).toBe(true);
  });

  it("does nothing while a spotlight plays, a scrub is open, or a menu, popover, preview, reading layer or sheet is open", () => {
    for (const layer of ["spotlightOpen", "scrubOpen", "menuOpen", "moreOpen", "linesOpen", "previewOpen", "readingOpen", "overlayOpen"] as const) {
      expect(undoAllowed({ ...none, [layer]: true }), layer).toBe(false);
    }
  });
});
