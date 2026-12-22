import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { describe, expect, it } from "vitest";

import { TEXT_FLOOR } from "../../ui/ui-scale.ts";
import { CONTAINER_RADIUS, CONTROL_RADIUS, ITEM_RADIUS, SHEET_RADIUS } from "../../ui/radius.ts";

// The type and radius tokens are rem, so the UI scale (the root layout sets NativeWind's rem to 14 times the factor) resizes them.
// Control is a fixed 999, a capsule: a shape and not a size.
const require = createRequire(import.meta.url);
const config = require("../../../tailwind.config.js") as { theme: { extend: Record<string, Record<string, unknown>> } };
const REM = /^-?\d+(\.\d+)?rem$/;
const isRem = (value: unknown) => typeof value === "string" && (REM.test(value) || value === "0");

describe("tailwind.config.js", () => {
  // The two smallest sizes read a variable, whose value never goes under the floor; every other size is a plain rem.
  const FLOORED = "var(--text-small)";

  it("writes every font size, line height and letter spacing in rem", () => {
    for (const [name, value] of Object.entries(config.theme.extend.fontSize!)) {
      const [size, extras] = value as [string, { lineHeight: string; letterSpacing?: string }];
      expect(name === "eyebrow" || name === "micro" ? size === FLOORED : isRem(size), `${name} size`).toBe(true);
      expect(isRem(extras.lineHeight), `${name} line height`).toBe(true);
      if (extras.letterSpacing !== undefined) expect(isRem(extras.letterSpacing), `${name} tracking`).toBe(true);
    }
  });

  // NativeWind's own compiler, on global.css's line: on a phone the size must still be the larger of 11 points and the scaled one. (It drops
  // a `max()` written as the font size itself without a word, so the text would fall back to React Native's 14.)
  it("draws the two smallest sizes at 11 points or more on a phone too", () => {
    const declared = /--text-small: ([^;]+);/.exec(readFileSync(new URL("../../../global.css", import.meta.url), "utf8"))?.[1];
    const { cssToReactNativeRuntime } = require("react-native-css-interop/css-to-rn") as { cssToReactNativeRuntime: (css: string, options: { inlineRem: false }) => { rootVariables?: Record<string, unknown>; rules: Record<string, { n: { d: unknown[] }[] }> } };
    const compiled = cssToReactNativeRuntime(`:root{--text-small:${declared}} .small{font-size:${FLOORED}}`, { inlineRem: false });
    const found = JSON.stringify(compiled.rootVariables?.["--text-small"]);
    expect(found).toContain(`"max",[${TEXT_FLOOR},[{},"rem",[0.7857`);
    expect(JSON.stringify(compiled.rules.small!.n[0]!.d)).toContain('"var",["--text-small"]');
  });

  it("has the four radii and no others: a capsule control, a 12 item, a 20 container and a 24 sheet", () => {
    const radii = config.theme.extend.borderRadius!;
    expect(Object.keys(radii).sort()).toEqual(["container", "control", "item", "sheet"]);
  });

  it("writes every radius but control in rem, the same points as src/ui/radius.ts", () => {
    const radii = config.theme.extend.borderRadius!;
    expect(radii.control).toBe(`${CONTROL_RADIUS}px`);
    for (const [name, points] of [["item", ITEM_RADIUS], ["container", CONTAINER_RADIUS], ["sheet", SHEET_RADIUS]] as const) {
      expect(isRem(radii[name]), name).toBe(true);
      expect(Number.parseFloat(radii[name] as string) * 14, name).toBeCloseTo(points);
    }
  });

  it("keeps the 44 pt hit floor fixed", () => {
    expect(config.theme.extend.minHeight!.touch).toBe("44px");
    expect(config.theme.extend.minWidth!.touch).toBe("44px");
  });
});
