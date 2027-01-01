import { describe, expect, it } from "vitest";

import { chipRowHeight, fitCard, inspectSize, numberRows, previewSideSize, previewSize, previewStrip, tokenLines, uprightCard } from "./preview-size.ts";

describe("the long-press preview", () => {
  it("fills a phone's width with a portrait card and leaves room for the buttons", () => {
    const size = previewSize(390, 760, false);
    expect(size.width).toBe(342);
    expect(size.height).toBeLessThanOrEqual(760 - 140);
    expect(size.width / size.height).toBeCloseTo(0.705, 2);
  });

  it("is bounded by the height on a short screen and on a tablet by a reading size", () => {
    expect(previewSize(800, 400, false).height).toBeLessThanOrEqual(260);
    expect(previewSize(1024, 1366, false).width).toBe(440);
  });

  it("lays a quest card on its side", () => {
    const size = previewSize(390, 760, true);
    expect(size.width).toBeGreaterThan(size.height);
    expect(size.width).toBeLessThanOrEqual(358);
  });

  it("on a landscape table, stands the card at the left as tall as the screen and leaves the right for its effects", () => {
    const size = previewSideSize(844, 390, false);
    expect(size.height).toBe(390 - 32);
    expect(size.width).toBeLessThan(844 * 0.55);
    expect(size.width / size.height).toBeCloseTo(0.705, 2);
    expect(previewSideSize(844, 390, true).width).toBeGreaterThan(previewSideSize(844, 390, true).height);
  });
});

describe("the Card screen's picture", () => {
  it("is sized by the pane's height and keeps the card's shape", () => {
    const size = inspectSize(600, 500);
    expect(size.height).toBe(468);
    expect(size.width / size.height).toBeCloseTo(0.705, 2);
  });

  it("is capped at 420 points wide on a roomy pane", () => {
    expect(inspectSize(700, 900).width).toBe(420);
  });

  it("is bounded by a narrow pane's width", () => {
    expect(inspectSize(300, 900).width).toBe(268);
  });

  it("scales the room and the card together", () => {
    const base = inspectSize(700, 900);
    const large = inspectSize(700 * 1.15, 900 * 1.15, 1.15);
    expect(large.width).toBe(Math.round(base.width * 1.15));
    expect(large.height).toBe(Math.round(base.height * 1.15));
  });
});

describe("the strip under an upright card", () => {
  const TOKENS = "3 damage · 2 progress · 4 resources · Exhausted";

  it("is Medium's at the phone's default text size: a 44 pt row of the cards with it and a two-line tokens line", () => {
    expect(tokenLines(TOKENS, 300)).toBe(2);
    expect(previewStrip({ chips: true, tokenRows: 2 })).toBe(44 + 16 + 12 + 40);
    expect(previewStrip({ chips: false, tokenRows: 0 })).toBe(0);
    // One row of keyword chips: a 44 pt target and an 8 pt gap, never more however many chips there are.
    expect(previewStrip({ chips: false, tokenRows: 0, keywords: true })).toBe(44 + 8);
    expect(previewStrip({ chips: false, tokenRows: 0, numberRows: 1 })).toBe(12 + 20);
    // Four plain numbers stand in one row on the narrowest phone, five changed ones at a larger text size in two.
    expect(numberRows(["2", "3", "1", "4/4"], 288)).toBe(1);
    expect(numberRows(["40 ▲", "3 ▲", "4 ▲", "3 ▲", "4/6 ▲"], 288, 1, 1.5)).toBe(2);
    // The chip row holds the label's line at a larger text size: the 44 pt target at 200%, the taller capsule past it.
    expect(chipRowHeight(1, 2)).toBe(44);
    expect(chipRowHeight(1, 3)).toBe(17 * 3 + 10);
    expect(previewStrip({ chips: false, tokenRows: 0, keywords: true }, 1, 2)).toBe(44 + 8);
    expect(previewStrip({ chips: false, tokenRows: 0, keywords: true }, 1, 3)).toBe(17 * 3 + 10 + 8);
    expect(previewStrip({ chips: true, tokenRows: 2, keywords: true })).toBe(44 + 16 + 44 + 8 + 12 + 40);
    expect(previewStrip({ chips: true, tokenRows: 0 }, 1.15)).toBe(Math.max(44, 44 * 1.15) + 16 * 1.15);
  });

  it("at a font scale of 2 counts the tokens line's own lines, each twice as tall, and takes them from the card, not the buttons", () => {
    const rows = tokenLines(TOKENS, 300, 1, 2);
    expect(rows).toBe(Math.ceil(TOKENS.length / Math.floor(300 / (7.2 * 2))));
    expect(rows).toBeGreaterThan(2);
    const strip = previewStrip({ chips: true, tokenRows: rows }, 1, 2);
    expect(strip).toBe(44 + 16 + 12 + rows * 20 * 2);
    const room = 667 - strip;
    expect(previewSize(390, room, false).height).toBeLessThan(previewSize(390, 667 - previewStrip({ chips: true, tokenRows: 2 }), false).height);
  });
});

describe("fitCard", () => {
  it("fits an upright card inside a sideways box, full height, and a sideways one inside an upright box, full width", () => {
    expect(fitCard({ width: 464, height: 327 }, false)).toEqual({ width: 231, height: 327 });
    expect(fitCard({ width: 250, height: 355 }, true)).toEqual({ width: 250, height: 176 });
  });

  it("keeps a card of the box's own shape at the box's size", () => {
    expect(fitCard({ width: 464, height: 327 }, true)).toEqual({ width: 464, height: 327 });
  });
});

describe("the upright large card with words under it", () => {
  const phone = (width: number, roomH: number, buttons: boolean, under: "none" | "names" | "text") => uprightCard({ width, roomH, strip: 0, landscape: false, s: 1, fontScale: 1, buttons, under });

  it("keeps at least 85% of its width without them, and stands no higher than the window", () => {
    for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 844]] as const) {
      for (const buttons of [false, true]) {
        const full = phone(width, height, buttons, "none").size;
        const { size, panel } = phone(width, height, buttons, "text");
        expect(size.width).toBeGreaterThanOrEqual(Math.round(full.width * 0.85));
        expect(size.width).toBeGreaterThanOrEqual(Math.min(236, width - 96));
        expect(panel).toBeGreaterThan(80);
        expect(size.height + 12 + panel + (buttons ? 76 : 16)).toBeLessThanOrEqual(height);
      }
    }
  });

  it("is as large as with nothing under it where only the names stand there", () => {
    for (const buttons of [false, true]) {
      expect(phone(320, 568, buttons, "names").size).toEqual(phone(320, 568, buttons, "none").size);
      expect(phone(320, 568, buttons, "names").panel).toBeGreaterThanOrEqual(52);
    }
  });

  it("gives the words the room of the buttons where there are none", () => {
    expect(phone(390, 844, false, "text").size.height).toBeGreaterThan(phone(390, 844, true, "text").size.height - 1);
    expect(phone(390, 844, false, "text").panel).toBe(Math.round(844 * 0.32 - 12));
  });
});
