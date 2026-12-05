// The table in a large window on the web and the desktop (docs/design-system-table.md, Wide window; src/ui/web/table-fit.ts): the fit frame's scale and insets, through the table's own layout
// (use-table-layout.ts) and the canvas size the view gives the layout (view.tsx), give the 1280 x 720 table drawn larger, with every card on the canvas and the command column close to the rows,
// and the fit changes no number at 1280 x 720 and below or with the switch off.
import { describe, expect, it, vi } from "vitest";

import { tableLayout, type LayoutViews, type PileViews } from "../../play/layout/layout.ts";
import { slotBounds } from "../../play/layout/hits.ts";
import { PILES, TABLE_ZONES, type PileView, type ZoneEntry, type ZoneId, type ZoneView } from "../../play/store/selectors.ts";
import { fitInsets, tableFit } from "../../ui/web/table-fit.ts";
import { TEXT_SCALES, WINDOWS } from "../../../test/harness/wide-windows.ts";
import { commandWidth } from "./command.ts";
import { useTableLayout, type TableLayoutInput } from "./use-table-layout.ts";

// use-table-layout.ts reads the bar's height from top-bar.tsx, which draws with react-native; its number is the layout module's.
vi.mock("./top-bar", async () => ({ TOP_BAR: (await import("../../play/chrome/top-bar-layout.ts")).TOP_BAR }));
// The peek banner is a component; the layout reads two of its numbers, which a table with no peek does not use.
vi.mock("../../play/readouts/peek-banner", () => ({ PEEK_ROOM: 0, PEEK_TOP: 0 }));
// useTableLayout is arithmetic over a useMemo; outside a render the memo just calls its function.
vi.mock("react", async (original) => ({ ...(await original<typeof import("react")>()), useMemo: <T>(make: () => T): T => make() }));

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

const SCALES = TEXT_SCALES;
const INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

// The hook is plain arithmetic once useMemo is mocked, so the test calls it as a function.
const layoutOf = useTableLayout;

const layoutInput = (screen: { width: number; height: number }, insets: typeof INSETS, s: number): TableLayoutInput => ({
  screen, insets, s, canvasX: 0, columnHeight: 0, dockHeight: 0, numbersRow: 0, dockHasNumbers: false, feet: null, peekWords: false, separate: false, questNumbers: false, scaleLive: false,
});

// What the table view gets at a window, a Text size and a fit: the scale and insets the fit frame hands down (fitInsets, the frame's own function), the layout the view asks for with them
// (the window's whole size, as the view passes `screen`), and the canvas the view draws from it: the row between the insets, less the command column, under the bar.
function canvasOf(width: number, height: number, scale: number, on: boolean, insets: typeof INSETS = INSETS) {
  const fit = tableFit(width, height, on);
  const s = fit.factor * scale;
  const seen = fitInsets(insets, fit);
  const layout = layoutOf(layoutInput({ width, height }, seen, s));
  return {
    s,
    fit,
    seen,
    layout,
    column: layout.commandWidth,
    width: width - seen.left - seen.right - layout.commandWidth,
    height: height - layout.barBottom,
  };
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

  it("is the same as without the fit at 1280 x 720 and smaller, with the switch off and where the factor is 1", () => {
    for (const scale of SCALES)
      for (const [width, height] of WINDOWS) {
        const off = canvasOf(width, height, scale, false);
        // Off: the Text size alone, the window's own insets, the whole window.
        expect(off.s).toBe(scale);
        expect(off.seen).toEqual(INSETS);
        expect(off.column).toBe(commandWidth(width, scale));
        expect(off.width).toBe(width - commandWidth(width, scale));
        const on = canvasOf(width, height, scale, true);
        if (on.fit.factor === 1) expect(on, `${width}x${height} ${scale}`).toEqual(off);
        if (width <= 1280 && height <= 720) expect(on.fit.factor).toBe(1);
      }
  });

  it("uses the whole window of a 1366 x 657 viewport, with no margin, as it does without the fit", () => {
    const c = canvasOf(1366, 657, 1, true);
    expect(c.fit).toEqual({ factor: 1, side: 0 });
    expect(c.seen).toEqual(INSETS);
    expect(c.width + c.column).toBe(1366);
  });

  it("adds the block's side margin to the window's insets: the canvas and the command column stand on the block", () => {
    const insets = { top: 0, right: 6, bottom: 0, left: 10 };
    const c = canvasOf(3440, 1440, 1, true, insets);
    expect(c.fit).toEqual({ factor: 2, side: 440 });
    expect(c.seen).toEqual({ top: 0, right: 446, bottom: 0, left: 450 });
    // The block is 1280 x 2 wide, less the window's own insets; its column is the 280 pt cap at the fitted scale.
    expect(c.width + c.column).toBe(2560 - 16);
    expect(c.column).toBe(560);
    expect(c.layout.narrow).toBe(false);
  });

  it("puts the block's right edge where the Text size's own table would put the window's, at the fitted scale", () => {
    for (const scale of SCALES) {
      const wide = canvasOf(3440, 1440, scale, true);
      const base = canvasOf(1280, 720, scale, true);
      expect((wide.width + wide.column) / wide.s).toBeCloseTo((base.width + base.column) / base.s, 6);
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
        if (c.fit.factor > 1) expect(layout.card.w, at).toBeGreaterThanOrEqual(Math.floor(today.card.w * c.fit.factor) - 2);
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
      for (const [width, height] of WINDOWS) if (canvasOf(width, height, scale, true).fit.factor > 1) expect(gap(width, height, scale), `${width}x${height} ${scale}`).toBeLessThanOrEqual(today + 0.35);
    }
    // At Medium the column stands within 1.5 cards of the rows at the sizes a desktop has.
    for (const [width, height] of WINDOWS.filter(([w, h]) => w >= 1366 && canvasOf(w, h, 1, true).fit.factor > 1)) expect(gap(width, height, 1), `${width}x${height}`).toBeLessThanOrEqual(1.5);
  });
});
