// The web's spotlight canvas is made anew when its WebGL context is lost (lost-context.ts): which canvases count as lost.
import { describe, expect, test } from "vitest";

import { contextLost } from "./lost-context.ts";

// A canvas whose context is of `kind`; asking for another kind gives null, as a browser does.
function canvasOf(kind: "webgl2" | "webgl" | null, lost: boolean) {
  return { getContext: (asked: string) => (asked === kind ? { isContextLost: () => lost } : null) };
}

describe("lost spotlight context", () => {
  test("a canvas with a live context of either kind is kept", () => {
    expect(contextLost(canvasOf("webgl2", false))).toBe(false);
    expect(contextLost(canvasOf("webgl", false))).toBe(false);
  });

  test("a canvas whose context is lost, or that has none, is made anew", () => {
    expect(contextLost(canvasOf("webgl2", true))).toBe(true);
    expect(contextLost(canvasOf("webgl", true))).toBe(true);
    expect(contextLost(canvasOf(null, false))).toBe(true);
  });
});
