import type { SkCanvas, SkFont, SkImage } from "@shopify/react-native-skia";
import { describe, expect, test, vi } from "vitest";

import { DIMMED_ALPHA, type Op } from "../../../campaign/feats/share/layout.ts";

// A paint that records what it was set to; a canvas that records its calls.
vi.mock("@shopify/react-native-skia", () => {
  const paint = () => {
    const state: Record<string, unknown> = {};
    return {
      state,
      setAntiAlias: () => undefined,
      setAlphaf: (a: unknown) => (state.alpha = a),
      setColor: (c: unknown) => (state.color = c),
      setStyle: (s: unknown) => (state.style = s),
      setStrokeWidth: (w: unknown) => (state.width = w),
      setMaskFilter: (m: unknown) => (state.mask = m),
      dispose: () => undefined,
    };
  };
  return {
    BlurStyle: { Normal: "normal" },
    FilterMode: { Linear: "linear" },
    MipmapMode: { None: "none" },
    PaintStyle: { Stroke: "stroke" },
    Skia: {
      Paint: paint,
      Color: (c: string) => `color:${c}`,
      XYWHRect: (x: number, y: number, w: number, h: number) => ({ x, y, w, h }),
      MaskFilter: { MakeBlur: (style: string, sigma: number) => ({ style, sigma, dispose: () => undefined }) },
    },
  };
});

// The worker shares its module cache between files (isolate off): card-skia.test.ts loads card-paint.ts over its own Skia mock, so this file loads it again over this one.
vi.resetModules();
const { paintOps } = await import("./card-paint.ts");

function fakeCanvas() {
  const calls: { fn: string; args: unknown[] }[] = [];
  const canvas = new Proxy({}, { get: (_t, fn: string) => (...args: unknown[]) => calls.push({ fn, args }) }) as unknown as SkCanvas;
  return { canvas, calls };
}

const image = { width: () => 400, height: () => 400 } as unknown as SkImage;
const font = { getGlyphIDs: (t: string) => [...t].map((c) => c.charCodeAt(0)), getGlyphWidths: (ids: number[]) => ids.map(() => 10) } as unknown as SkFont;

describe("paintOps", () => {
  test("each op becomes its Skia call, in list order, with the kit's pictures", () => {
    const ops: Op[] = [
      { op: "ground", look: "light", size: "post", x: 0, y: 0, width: 1080, height: 1350 },
      { op: "shadow", x: 100, y: 100, width: 200, height: 200, dx: 10, dy: 20, blur: 30, color: "rgba(0,0,0,0.5)" },
      { op: "badge", source: "feat", badge: "k", x: 100, y: 100, size: 200 },
      { op: "line", x1: 0, y1: 5, x2: 50, y2: 5, width: 2, color: "#fff" },
      { op: "text", text: "ab", role: "body", size: 20, color: "#000", x: 100, y: 500, maxWidth: 800, align: "right", letterSpacing: 2 },
    ];
    const asked: string[] = [];
    const { canvas, calls } = fakeCanvas();
    paintOps(canvas, ops, {
      font: () => font,
      ground: (look, size) => (asked.push(`g:${look}-${size}`), image),
      badge: (source, key) => (asked.push(`b:${source}:${key}`), image),
    });
    expect(asked).toEqual(["g:light-post", "b:feat:k"]);
    expect(calls.map((c) => c.fn)).toEqual(["drawImageRectOptions", "drawOval", "drawImageRectOptions", "drawLine", "drawGlyphs"]);
    // The ground is drawn with no paint argument, and fills the op's rectangle.
    expect(calls[0]?.args).toHaveLength(5);
    expect(calls[0]?.args[2]).toEqual({ x: 0, y: 0, w: 1080, h: 1350 });
    // The shadow is the op's box as an ellipse, moved by the offset.
    expect(calls[1]?.args[0]).toEqual({ x: 100 + 10, y: 100 + 20, w: 200, h: 200 });
    // The badge fills its square.
    expect(calls[2]?.args[2]).toEqual({ x: 100, y: 100, w: 200, h: 200 });
    expect(calls[3]?.args.slice(0, 4)).toEqual([0, 5, 50, 5]);
    // Right-aligned text: the run is 2 glyphs of 10 plus 2 spacing each = 24 wide, so it starts 24 left of x; baseline is the op's y.
    expect(calls[4]?.args.slice(2, 4)).toEqual([76, 500]);
  });

  test("a dimmed badge is drawn with the dimmed opacity, and a plain one with no paint", () => {
    const { canvas, calls } = fakeCanvas();
    const ops: Op[] = [
      { op: "badge", source: "feat", badge: "a", x: 0, y: 0, size: 10 },
      { op: "badge", source: "feat", badge: "b", x: 20, y: 0, size: 10, dimmed: true },
    ];
    paintOps(canvas, ops, { font: () => font, ground: () => null, badge: () => image });
    // No sixth argument at all: the phone's Skia throws on an `undefined` paint.
    expect(calls[0]?.args).toHaveLength(5);
    expect((calls[1]?.args[5] as { state: { alpha: number } }).state.alpha).toBe(DIMMED_ALPHA);
  });

  test("a picture the kit lacks is left out", () => {
    const { canvas, calls } = fakeCanvas();
    paintOps(canvas, [{ op: "badge", source: "printed", badge: "x", x: 0, y: 0, size: 10 }], { font: () => font, ground: () => null, badge: () => null });
    expect(calls).toEqual([]);
  });
});
