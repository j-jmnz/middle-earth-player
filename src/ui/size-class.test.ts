import { describe, expect, it } from "vitest";

import { ACTION_GROUP, BUTTON_MIN, EXPANDED_MIN, LARGE_MIN, MEDIUM_ACTION_GROUP, MEDIUM_MIN, READABLE, SIDEBAR, WIDE, barFrame, capWidth, columnsFor, fieldCap, SEARCH_WIDTH, fillsWidth, gutter, isHalvesScreen, isLargeWindow, heightUnderKeyboard, isShortWindow, isSmallPhone, isSmallTable, isTabletScreen, measuredWidth, paneWidths, roomWidth, rowPads, showsRail, sidePads, sizeClass, settingLineStyles, tabsAtSide, SETTING_WORDS_MIN } from "./size-class.ts";

describe("size class", () => {
  it("tells a tablet by its shorter side", () => {
    expect(isTabletScreen(390, 844)).toBe(false);
    expect(isTabletScreen(844, 390)).toBe(false);
    expect(isTabletScreen(744, 1133)).toBe(true);
    expect(isTabletScreen(834, 1194)).toBe(true);
    expect(isTabletScreen(600, 960)).toBe(true);
    expect(isTabletScreen(599, 960)).toBe(false);
  });

  it("classes the device windows", () => {
    expect(sizeClass(390)).toBe("compact");
    expect(sizeClass(844)).toBe("expanded");
    expect(sizeClass(744)).toBe("medium");
    expect(sizeClass(1133)).toBe("expanded");
    expect(sizeClass(834)).toBe("medium");
    expect(sizeClass(1194)).toBe("expanded");
    expect(sizeClass(600)).toBe("medium");
    expect(sizeClass(960)).toBe("expanded");
  });

  it("changes class exactly at the thresholds", () => {
    expect(sizeClass(MEDIUM_MIN - 1)).toBe("compact");
    expect(sizeClass(MEDIUM_MIN)).toBe("medium");
    expect(sizeClass(EXPANDED_MIN - 1)).toBe("medium");
    expect(sizeClass(EXPANDED_MIN)).toBe("expanded");
  });

  it("measures in logical points at another scale", () => {
    expect(sizeClass(834, 1.15)).toBe("medium");
    expect(sizeClass(1194, 1.15)).toBe("expanded");
    expect(sizeClass(1194, 0.875)).toBe("expanded");
    expect(sizeClass(744, 0.875)).toBe("expanded");
    expect(sizeClass(390, 0.875)).toBe("compact");
    expect(sizeClass(430, 0.875)).toBe("compact");
  });

  it("calls a phone on its side short and a tablet not", () => {
    expect(isShortWindow(390)).toBe(true);
    expect(isShortWindow(844)).toBe(false);
    expect(isShortWindow(834)).toBe(false);
    expect(isShortWindow(744)).toBe(false);
    expect(isShortWindow(390, 1.15)).toBe(true);
    expect(isShortWindow(540, 1.15)).toBe(true);
    expect(isShortWindow(560, 1.15)).toBe(false);
  });

  it("calls a small phone upright small, and no phone on its side or taller one", () => {
    for (const [width, height] of [[320, 568], [360, 640], [375, 667]] as const) {
      expect(isSmallPhone(width, height, 0.875), `${width}x${height}`).toBe(true);
      expect(isSmallPhone(height, width, 0.875), `${height}x${width}`).toBe(false);
    }
    expect(isSmallPhone(390, 844, 0.875)).toBe(false);
    expect(isSmallPhone(390, 844)).toBe(false);
    // The room decides: the same phone at a large UI scale has a small one's.
    expect(isSmallPhone(390, 844, 1.15)).toBe(true);
    expect(isSmallPhone(700, 700, 0.875)).toBe(false);
    // A browser's keyboard hides the foot of the page and changes neither phone.
    expect(isSmallPhone(412, heightUnderKeyboard(500, 800), 0.875)).toBe(false);
    expect(isSmallPhone(375, heightUnderKeyboard(367, 667), 0.875)).toBe(true);
    expect(heightUnderKeyboard(667, 0)).toBe(667);
  });

  it("calls a table small under 380 points tall, however wide", () => {
    expect([320, 360, 375, 379].map((height) => isSmallTable(height))).toEqual([true, true, true, true]);
    expect([380, 390, 744].map((height) => isSmallTable(height))).toEqual([false, false, false]);
  });

  it("shows the rail only when expanded", () => {
    expect(showsRail("compact")).toBe(false);
    expect(showsRail("medium")).toBe(false);
    expect(showsRail("expanded")).toBe(true);
    // A phone on its side has its tabs at the left too, where a dock would take a fifth of the height; upright, and in a taller medium window, the dock stays.
    expect(tabsAtSide("medium", true)).toBe(true);
    expect(tabsAtSide("expanded", false)).toBe(true);
    expect(tabsAtSide("medium", false)).toBe(false);
    expect(tabsAtSide("compact", true)).toBe(false);
  });

  it("calls a window large from 1200 logical points, unless it is short", () => {
    expect(isLargeWindow(LARGE_MIN - 1, 800)).toBe(false);
    expect(isLargeWindow(LARGE_MIN, 800)).toBe(true);
    expect(isLargeWindow(1920, 1080)).toBe(true);
    expect(isLargeWindow(1440, 470)).toBe(false);
    expect(isLargeWindow(1366, 800, 1.15)).toBe(false);
    expect(isLargeWindow(1380, 800, 1.15)).toBe(true);
    expect(isLargeWindow(1050, 800, 0.875)).toBe(true);
    expect(sizeClass(LARGE_MIN)).toBe("expanded");
  });

  it("takes the sidebar from the room of a large window only", () => {
    expect(roomWidth(1440, true)).toBe(1440 - SIDEBAR);
    expect(roomWidth(1440, true, 1.15)).toBeCloseTo(1440 - SIDEBAR * 1.15, 6);
    expect(roomWidth(1000, false)).toBe(1000);
  });

  it("starts a column at the page inset beside a rail, and centres it else", () => {
    expect(sidePads(77, false)).toEqual({ left: 77, right: 77 });
    expect(sidePads(77, true)).toEqual({ left: 0, right: 154 });
    expect(sidePads(0, true)).toEqual({ left: 0, right: 0 });
  });

  it("caps a column outside compact, scaled", () => {
    expect(capWidth("compact", "readable")).toBeNull();
    expect(capWidth("medium", "readable")).toBe(READABLE);
    expect(capWidth("expanded", "wide")).toBe(WIDE);
    expect(capWidth("medium", "readable", 1.15)).toBeCloseTo(READABLE * 1.15, 6);
    expect(capWidth("expanded", 860, 1.15)).toBeCloseTo(860 * 1.15, 6);
    expect(capWidth("compact", 860)).toBeNull();
  });

  it("centres a capped column with a gutter, and none in compact", () => {
    expect(gutter(390, "compact", "readable")).toBe(0);
    expect(gutter(834, "medium", "readable")).toBe(97);
    expect(gutter(500, "medium", "readable")).toBe(0);
    expect(gutter(1194, "expanded", "wide")).toBe(77);
  });

  it("splits the width into a side pane held to its range and a main pane", () => {
    for (const kind of ["list-detail", "supporting"] as const) {
      for (const width of [840, 1000, 1100, 1366]) {
        const { side, main, gap } = paneWidths(kind, width);
        expect(gap).toBe(24);
        expect(side + gap + main).toBeLessThanOrEqual(width);
        expect(side + gap + main).toBeGreaterThanOrEqual(width - 1);
        expect(side).toBeGreaterThanOrEqual(320);
        expect(side).toBeLessThanOrEqual(kind === "list-detail" ? 400 : 480);
      }
    }
    expect(paneWidths("list-detail", 1366).side).toBe(400);
    expect(paneWidths("supporting", 1366).side).toBe(480);
    expect(paneWidths("list-detail", 840).side).toBe(320);
  });

  it("takes another range for a screen that asks", () => {
    expect(paneWidths("list-detail", 1366, 1, { min: 360, max: 440 }).side).toBe(440);
    expect(paneWidths("list-detail", 840, 1, { min: 360, max: 440 }).side).toBe(360);
    expect(paneWidths("supporting", 1000, 1, { min: 360, max: 440 }).side).toBe(360);
  });

  it("floors the side so the panes and the gap fit a fractional width", () => {
    const { side, main, gap } = paneWidths("supporting", 901, 1.15);
    expect(Number.isInteger(side)).toBe(true);
    expect(Number.isInteger(main)).toBe(true);
    expect(side + gap + main).toBeLessThanOrEqual(901);
    expect(side + gap + main).toBeGreaterThan(901 - 2);
  });

  it("never lets the side pane pass the room when the room is under the minimum", () => {
    const { side, main, gap } = paneWidths("list-detail", 330);
    expect(side).toBe(306);
    expect(main).toBe(0);
    expect(side + gap + main).toBeLessThanOrEqual(330);
    expect(paneWidths("list-detail", 10).side).toBe(0);
  });

  it("scales the panes' range and gap", () => {
    const { side, gap } = paneWidths("list-detail", 1400, 1.15);
    expect(side).toBe(Math.floor(400 * 1.15));
    expect(gap).toBeCloseTo(24 * 1.15, 6);
  });

  it("counts columns that fit, never under the minimum", () => {
    expect(columnsFor(342, 107, 10, 1, 3)).toBe(3);
    expect(columnsFor(100, 107, 10, 1, 3)).toBe(3);
    expect(columnsFor(1000, 166, 10)).toBe(5);
    expect(columnsFor(1000, 166, 10, 1.15)).toBe(4);
    expect(columnsFor(50, 300, 12)).toBe(1);
  });
});

describe("measured width", () => {
  it("takes each measured width", () => {
    expect(measuredWidth(0, 1280)).toBe(1280);
    expect(measuredWidth(1280, 844)).toBe(844);
  });

  // A screen under the one on top is hidden and reports 0: its panes stay mounted, so a pool keeps its filters (TwoPane).
  it("keeps the last width when a hidden screen reports 0", () => {
    expect(measuredWidth(1280, 0)).toBe(1280);
    expect(measuredWidth(0, 0)).toBe(0);
  });

  it("keeps a height the same way, less a bottom inset that leaves none", () => {
    expect(measuredWidth(700, 0 - 34)).toBe(700);
    expect(measuredWidth(700, 500 - 34)).toBe(466);
  });
});

describe("control widths", () => {
  it("fills the width in compact, wherever the control stands", () => {
    expect(fillsWidth("compact", "page")).toBe(true);
    expect(fillsWidth("compact", "sheet")).toBe(true);
  });

  it("is as wide as its words outside compact, on a page or in a sheet", () => {
    for (const size of ["medium", "expanded"] as const) {
      expect(fillsWidth(size, "page")).toBe(false);
      expect(fillsWidth(size, "sheet")).toBe(false);
      expect(fillsWidth(size, "parent")).toBe(true);
      expect(fillsWidth(size, "page", true)).toBe(true);
    }
  });

  it("keeps the minimum under the group's cap and a compact window", () => {
    expect(BUTTON_MIN).toBeLessThan(ACTION_GROUP);
    expect(BUTTON_MIN).toBeLessThan(MEDIUM_MIN / 2);
  });
});

describe("settingLineStyles", () => {
  it("is a wrapping row whose words keep a minimum, at the UI scale", () => {
    const line = settingLineStyles(1.5);
    expect(line.box).toMatchObject({ flexDirection: "row", flexWrap: "wrap" });
    expect(line.words.flexBasis).toBe(SETTING_WORDS_MIN * 1.5);
    expect(line.control.width).toBeUndefined();
  });

  it("gives a control with no width of its own the one asked for", () => {
    expect(settingLineStyles(2, 280).control.width).toBe(560);
  });
});

describe("rowPads", () => {
  it("starts an un-inset row at the page inset beside a rail or sidebar", () => {
    expect(rowPads(0, true, 24)).toEqual({ paddingLeft: 24, paddingRight: 24 });
    expect(rowPads(200, true, 24)).toEqual({ paddingLeft: 24, paddingRight: 376 });
  });

  it("centres a capped column elsewhere, never under the page inset", () => {
    expect(rowPads(80, false, 24)).toEqual({ paddingHorizontal: 80 });
    expect(rowPads(10, false, 36)).toEqual({ paddingHorizontal: 36 });
    expect(rowPads(0, false, 24)).toBeUndefined();
  });
});

describe("barFrame", () => {
  it("leaves a compact window's bar as it was", () => {
    expect(barFrame("compact", false, undefined)).toBeNull();
    expect(barFrame("compact", false, "sheet")).toBeNull();
  });

  it("stands the group at the start of the page's column, as wide as what it holds", () => {
    expect(barFrame("medium", false, undefined)).toEqual({ column: { width: "100%", maxWidth: READABLE, alignSelf: "center" }, group: { alignSelf: "flex-start", maxWidth: MEDIUM_ACTION_GROUP }, slot: "page" });
    expect(barFrame("expanded", true, undefined, 2)).toEqual({ column: { width: "100%", maxWidth: 2 * READABLE, alignSelf: "flex-start" }, group: { alignSelf: "flex-start", maxWidth: 2 * ACTION_GROUP }, slot: "page" });
    expect(barFrame("expanded", true, "fill")?.column).toEqual({});
  });

  it("centres the group under a floating sheet", () => {
    expect(barFrame("expanded", true, "sheet")).toEqual({ column: {}, group: { alignSelf: "center", maxWidth: ACTION_GROUP }, slot: "sheet" });
  });
});

describe("fieldCap", () => {
  it("leaves a phone's field alone and caps a wider window's", () => {
    expect(fieldCap("compact", 1)).toBeUndefined();
    expect(fieldCap("medium", 1)).toEqual({ maxWidth: SEARCH_WIDTH });
    expect(fieldCap("expanded", 1.5, 420)).toEqual({ maxWidth: 630 });
  });

  it("tells a screen that can show both players' halves by its longer and its shorter side, and never a phone's", () => {
    expect(isHalvesScreen(1000, 640)).toBe(true);
    expect(isHalvesScreen(768, 1024)).toBe(true);
    expect(isHalvesScreen(932, 430)).toBe(false);
    expect(isHalvesScreen(430, 932)).toBe(false);
  });
});
