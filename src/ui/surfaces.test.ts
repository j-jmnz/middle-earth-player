import { describe, expect, it } from "vitest";

import { floatingSurface, FLOATING_ALPHA, noticeSurface, PRESSED_FILTER, segmentSurface, glassSurface, slateSurface, textSurface, chipSurface, featSeatSurface } from "./surfaces.ts";
import { tableTokens, tableTokensByTheme } from "./tokens.ts";

const lightTableTokens = tableTokensByTheme.light;
const mordorTableTokens = tableTokensByTheme.mordor;

const alphas = (css: string) => [...css.matchAll(/rgba\([^)]*,([\d.]+)\)/g)].map((match) => Number(match[1]));

describe("the surfaces that float over the dock's words", () => {
  it("are opaque on every theme: every colour in the fill is at least 0.97", () => {
    for (const t of [tableTokens, lightTableTokens, mordorTableTokens]) {
      const look = floatingSurface(t);
      const found = [...alphas(look.backgroundColor), ...alphas(look.backgroundImage ?? "")];
      expect(found.length).toBeGreaterThan(0);
      for (const alpha of found) expect(alpha).toBeGreaterThanOrEqual(0.97);
      expect(FLOATING_ALPHA).toBeGreaterThanOrEqual(0.97);
    }
  });

  it("include the banner's plain fill at the floating share (the table menu, a pile's list): opaque, flat, the banner's colour", () => {
    for (const t of [tableTokens, lightTableTokens, mordorTableTokens]) {
      const look = noticeSurface(FLOATING_ALPHA, t);
      expect(look.backgroundImage).toBeUndefined();
      for (const alpha of alphas(look.backgroundColor)) expect(alpha).toBeGreaterThanOrEqual(0.97);
      expect(look.backgroundColor.replace(/,[\d.]+\)$/, ")")).toBe(noticeSurface(0.9, t).backgroundColor.replace(/,[\d.]+\)$/, ")"));
    }
  });
});

describe("a pressed button darkens", () => {
  it("keeps its rest fill and adds the darkening filter, on every theme", () => {
    for (const t of [tableTokens, lightTableTokens, mordorTableTokens]) {
      for (const look of [slateSurface, glassSurface, (pressed: boolean, tokens: typeof t) => chipSurface(false, pressed, tokens), (pressed: boolean, tokens: typeof t) => chipSurface(true, pressed, tokens), (pressed: boolean, tokens: typeof t) => segmentSurface(tokens, pressed)]) {
        const rest = look(false, t);
        const held = look(true, t);
        expect(held.backgroundColor).toBe(rest.backgroundColor);
        expect(rest.filter).toBeUndefined();
        expect(held.filter).toBe(PRESSED_FILTER);
      }
      expect(textSurface(false, t).backgroundColor).toBe("transparent");
      expect(textSurface(true, t).backgroundColor).not.toBe("transparent");
    }
  });
});

describe("the seat under a feat's picture", () => {
  it("is a flat fill on every theme: parchment under a dark picture, a dark seat under a pale one", () => {
    for (const t of [tableTokens, lightTableTokens, mordorTableTokens]) {
      expect(featSeatSurface(true, t)).toEqual({ backgroundColor: t.paperPressed });
      expect(featSeatSurface(false, t)).toEqual({ backgroundColor: t === lightTableTokens ? tableTokens.paperEdge : t.dusk });
    }
  });
});
