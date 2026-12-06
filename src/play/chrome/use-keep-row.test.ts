// Where the scroll goes to keep a row in place (use-keep-row.ts, keptScroll): the row's top stays where it was on the screen, within what the content allows.
import { describe, expect, it } from "vitest";

import { keptScroll } from "./use-keep-row.ts";

describe("keeping a row where it was", () => {
  it("scrolls so the row's top is where it was on the screen", () => {
    // The row was at 160 on the screen; larger text moved it to 1010 in the content and the scroll's window from 40 to 60 below the panel's top.
    expect(keptScroll({ panelY: 0, viewY: 60, viewHeight: 300, contentHeight: 1600, groupY: 900, rowY: 110 }, 160)).toBe(910);
    // The frame moved too: the panel starts 12 lower, and the scroll makes up for it.
    expect(keptScroll({ panelY: 12, viewY: 60, viewHeight: 300, contentHeight: 1600, groupY: 900, rowY: 110 }, 160)).toBe(922);
    // Smaller text moves it up.
    expect(keptScroll({ panelY: 0, viewY: 40, viewHeight: 300, contentHeight: 900, groupY: 500, rowY: 40 }, 160)).toBe(420);
  });

  it("puts the row at the window's top when the title above the scroll grew past where the row was", () => {
    expect(keptScroll({ panelY: 0, viewY: 90, viewHeight: 200, contentHeight: 1600, groupY: 900, rowY: 110 }, 60)).toBe(1010);
  });

  it("stops at the content's ends", () => {
    expect(keptScroll({ panelY: 0, viewY: 0, viewHeight: 300, contentHeight: 700, groupY: 500, rowY: 40 }, 20)).toBe(400);
    expect(keptScroll({ panelY: 0, viewY: 0, viewHeight: 300, contentHeight: 700, groupY: 60, rowY: 20 }, 200)).toBe(0);
    // Content shorter than the window never scrolls.
    expect(keptScroll({ panelY: 0, viewY: 0, viewHeight: 300, contentHeight: 200, groupY: 100, rowY: 20 }, 10)).toBe(0);
  });
});
