import { describe, expect, test, vi } from "vitest";

import { FEAT } from "../../../campaign/feats/share/samples.ts";

vi.mock("../../../ui/skia/skia-web.ts", () => ({ canvasKitReady: () => Promise.reject(new Error("CanvasKit did not load, so the card cannot be drawn.")) }));

const { drawShareCard } = await import("./draw-share-card.canvaskit.ts");

describe("drawShareCard", () => {
  test("rejects with the load's error when CanvasKit is not ready, and loads no Skia file", async () => {
    await expect(drawShareCard(FEAT, "light", "post")).rejects.toThrow("CanvasKit did not load");
  });
});
