// The share card's fonts (card-skia.ts): each is set to unhinted, linear advances, so Skia's measure equals the glyph-advance table the bot lays its card out with (campaign/feats/share/table-measure.ts).
// Skia's default advances are hinted and differ by up to about 8 px over a line (measured on CanvasKit); a mock stands in for Skia here, since the real one is the browser's or the phone's.
import { describe, expect, it, vi } from "vitest";

const made: { setSubpixel: ReturnType<typeof vi.fn>; setLinearMetrics: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn> }[] = [];

vi.mock("@shopify/react-native-skia", () => ({
  ImageFormat: { PNG: 4 },
  loadData: vi.fn(),
  Skia: {
    Font: vi.fn(() => {
      const font = { setSubpixel: vi.fn(), setLinearMetrics: vi.fn(), dispose: vi.fn() };
      made.push(font);
      return font;
    }),
  },
}));

vi.mock("../files.generated.ts", () => ({ FEAT_FILES: {} }));
vi.mock("./card-assets.ts", () => ({ FONT_FILES: {}, GROUND_FILES: {} }));

const { fontsOf } = await import("./card-skia.ts");

describe("fontsOf", () => {
  it("sets every font to subpixel positioning and linear metrics, once for each role and size", () => {
    const faces = { display: {}, body: {}, bodySemi: {}, bodyBold: {} } as never;
    const { font, dispose } = fontsOf(faces);
    font("body", 28);
    font("body", 28);
    font("display", 60);
    expect(made).toHaveLength(2);
    for (const one of made) {
      expect(one.setSubpixel).toHaveBeenCalledWith(true);
      expect(one.setLinearMetrics).toHaveBeenCalledWith(true);
    }
    dispose();
    expect(made.every((one) => one.dispose.mock.calls.length === 1)).toBe(true);
  });
});
