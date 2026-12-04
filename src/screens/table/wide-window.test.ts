// The table in a large window on the web and the desktop (docs/design-system-table.md, Wide window; src/ui/web/table-fit.ts): the fitted scale and the block's width give the table the
// 1280 x 720 table drawn larger, with every card on the canvas and the command column close to the rows, and the fit changes no number at 1280 x 720 or with the switch off.
import { describe, expect, it } from "vitest";

import { tableLayout, type LayoutViews, type PileViews } from "../../play/layout/layout.ts";
import { slotBounds } from "../../play/layout/hits.ts";
import { PILES, TABLE_ZONES, type PileView, type ZoneEntry, type ZoneId, type ZoneView } from "../../play/store/selectors.ts";
import { tableFit } from "../../ui/web/table-fit.ts";
import { commandWidth } from "./command.ts";
import { TOP_BAR, BAR_TOP } from "../../play/chrome/top-bar-layout.ts";
import { UI_SCALES } from "../../ui/ui-scale.ts";

type Card = ZoneEntry["card"];
const card = (id: string, zone: Card["zone"]): Card => ({ id, code: `c${id}`, zone, exhausted: false, damage: 0, progress: 0, resources: 0, host: null, attachments: [], committed: false, shadowId: null, face: "up", controller: 0, enteredPlay: 0 });
const entry = (c: Card): ZoneEntry => ({ card: c, attached: [], paired: [], fight: null });
const ids = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}${i}`);

// A busy table: a stage, a location, five staging cards, two engaged enemies, five heroes and allies in play and a hand of 7 (the duo fixture's size).
function table(hand: number): { views: LayoutViews; piles: PileViews } {
  const zones: Record<ZoneId, readonly ZoneEntry[]> = {
    questStage: [entry(card("q", "questStage"))],
    staging: ids("s", 5).map((id) => entry(card(id, "staging"))),
    activeLocation: [entry(card("l", "activeLocation"))],
    secondActiveLocation: [],
    engaged: ids("e", 2).map((id) => entry(card(id, "engaged"))),
    play: ids("p", 5).map((id) => entry(card(id, "play"))),
    hand: ids("h", hand).map((id) => entry(card(id, "hand"))),
  };
  const built = Object.fromEntries(TABLE_ZONES.map((zone) => [zone, { zone, seat: 0, entries: zones[zone] } satisfies ZoneView])) as unknown as LayoutViews;
  const piles = Object.fromEntries(PILES.map((pile) => [pile, { pile, seat: 0, ids: ["x"], top: null } satisfies PileView])) as unknown as PileViews;
  return { views: built, piles };
}

const WINDOWS: readonly [number, number][] = [[844, 390], [1280, 720], [1366, 768], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160], [2560, 1080]];
const SCALES = [UI_SCALES.small, UI_SCALES.medium, UI_SCALES.large, UI_SCALES.xlarge];

// What the table view leaves the canvas at a window, a Text size and a fit: the block less the command column wide, the window under the bar and the bar's margin.
function canvasOf(width: number, height: number, scale: number, on: boolean) {
  const { factor, side } = tableFit(width, height, on);
  const s = factor * scale;
  const block = width - 2 * side;
  const column = commandWidth(block, s);
  return { s, factor, side, block, column, width: block - column, height: height - Math.max(0, BAR_TOP * s) - TOP_BAR * s };
}

describe("the table in a wide window", () => {
  it("leaves the command column its 210 to 280 pt, at the scale it is drawn at, in every block", () => {
    for (const scale of SCALES)
      for (const [width, height] of WINDOWS) {
        const c = canvasOf(width, height, scale, true);
        expect(c.column).toBeLessThanOrEqual(280 * c.s + 1);
        expect(c.column).toBeGreaterThanOrEqual(210 * c.s - 1);
      }
  });

  it("is the same as today at 1280 x 720 and smaller, and with the fit off", () => {
    for (const scale of SCALES)
      for (const [width, height] of WINDOWS) {
        const today = canvasOf(width, height, scale, false);
        expect(today.factor).toBe(1);
        expect(today.side).toBe(0);
        if (width <= 1280 && height <= 720) expect(canvasOf(width, height, scale, true)).toEqual(today);
        const plain = { ...today };
        expect(plain.s).toBe(scale);
        expect(plain.column).toBe(commandWidth(width, scale));
      }
  });

  it("draws the table of the logical window, larger, so every card stands on the canvas and nothing overlaps", () => {
    for (const scale of SCALES)
      for (const [width, height] of WINDOWS) {
        const c = canvasOf(width, height, scale, true);
        const { views, piles } = table(7);
        const layout = tableLayout(c.width, c.height, views, piles, { scale: c.s, column: c.column });
        const at = `${width}x${height} ${scale}`;
        const rows = layout.slots.filter((slot) => slot.zone !== "hand" && slot.kind === "card");
        for (const slot of layout.slots) {
          const box = slotBounds(slot);
          expect(box.x, at).toBeGreaterThanOrEqual(0);
          expect(box.x + box.w, at).toBeLessThanOrEqual(c.width + 0.5);
          if (slot.zone !== "hand") expect(box.y + box.h, at).toBeLessThanOrEqual(c.height);
        }
        // Crowded rows fan over themselves on purpose: the rows are told apart, one zone from the next.
        for (const [i, a] of rows.entries())
          for (const b of rows.slice(i + 1).filter((other) => other.zone !== a.zone)) {
            const apart = a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5;
            expect(apart, `${at} ${a.id} ${b.id}`).toBe(true);
          }
        // A card is what the 1280 x 720 window gives at this Text size, times the factor (to the point the card's size rounds to).
        const base = canvasOf(1280, 720, scale, true);
        const today = tableLayout(base.width, base.height, views, piles, { scale: base.s, column: base.column });
        if (width > 1280 || height > 720) expect(layout.card.w, at).toBeGreaterThanOrEqual(Math.floor(today.card.w * c.factor) - 2);
      }
  });

  it("puts the command column as close to the rows as the 1280 x 720 table does, in every window", () => {
    const gap = (width: number, height: number, scale: number) => {
      const c = canvasOf(width, height, scale, true);
      const { views, piles } = table(7);
      const layout = tableLayout(c.width, c.height, views, piles, { scale: c.s, column: c.column });
      const rowsEnd = Math.max(...layout.slots.filter((slot) => slot.zone !== "hand" && slot.kind === "card").map((slot) => slot.x + slot.w));
      return (c.width - rowsEnd) / layout.card.w;
    };
    for (const scale of SCALES) {
      const today = gap(1280, 720, scale);
      for (const [width, height] of WINDOWS) if (width > 1280 || height > 720) expect(gap(width, height, scale), `${width}x${height} ${scale}`).toBeLessThanOrEqual(today + 0.35);
    }
    // At Medium the column stands within 1.5 cards of the rows at the sizes a desktop has.
    for (const [width, height] of WINDOWS.filter(([w]) => w >= 1366)) expect(gap(width, height, 1), `${width}x${height}`).toBeLessThanOrEqual(1.5);
  });
});
