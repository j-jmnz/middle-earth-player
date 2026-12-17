// The avatar tints (avatar-tint.ts, tokens.ts): each theme has all six tokens, the hero is the brightest and the enemy the warmest of the kinds
// on the dark themes, the glow stands clear of the hero's tint and of the accent, and the tinted images are keyed by what they draw with.
import { describe, expect, it } from "vitest";

import { hexBytes, tableTokensByTheme, type TableTokens } from "../../../ui/tokens.ts";
import { AVATAR_TINTS, liftMatrix, liftsMist, masterOf, tintColour, tintKey } from "./avatar-tint.ts";

const THEMES = ["dark", "light", "mordor"] as const;
const distance = (a: string, b: string): number => {
  const [x, y] = [hexBytes(a), hexBytes(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
// Relative luminance (WCAG) of a "#RRGGBB" colour.
const luminance = (hex: string): number => {
  const [r, g, b] = hexBytes(hex).map((byte) => ((byte / 255 <= 0.03928 ? byte / 255 / 12.92 : ((byte / 255 + 0.055) / 1.055) ** 2.4)));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};
const warmth = (hex: string): number => {
  const [r, , b] = hexBytes(hex);
  return (r + 1) / (b + 1);
};
const kinds = (t: TableTokens) => [t.avatarHero, t.avatarAlly, t.avatarEnemy, t.avatarLocation];

describe("avatar tints", () => {
  for (const theme of THEMES) {
    const t = tableTokensByTheme[theme];

    it(`${theme} has six colours, and the objective's differs from every kind's`, () => {
      for (const colour of [...kinds(t), t.avatarObjective, t.avatarGlow]) expect(colour).toMatch(/^#[0-9A-F]{6}$/);
      for (const colour of kinds(t)) expect(distance(colour, t.avatarObjective), colour).toBeGreaterThan(40);
    });

    it(`${theme} enemy is the warmest of the kinds`, () => {
      const warmest = Math.max(...kinds(t).map(warmth));
      expect(warmth(t.avatarEnemy)).toBe(warmest);
    });

    it(`${theme} glow stands clear of the hero's tint and of the accent`, () => {
      expect(distance(t.avatarGlow, t.avatarHero)).toBeGreaterThan(60);
      expect(distance(t.avatarGlow, t.accent)).toBeGreaterThan(40);
    });
  }

  for (const theme of ["dark", "mordor"] as const) {
    it(`${theme} hero is the brightest of the kinds, and the mist is lifted`, () => {
      const t = tableTokensByTheme[theme];
      expect(luminance(t.avatarHero)).toBe(Math.max(...kinds(t).map(luminance)));
      expect(liftsMist(t)).toBe(true);
    });
  }

  it("lifts nothing on Light, and its tints are ink on the pale ground", () => {
    const t = tableTokensByTheme.light;
    expect(liftsMist(t)).toBe(false);
    for (const colour of [...kinds(t), t.avatarObjective]) expect(luminance(colour)).toBeLessThan(0.2);
  });

  it("draws an objective from the ally, hero or location master in the objective's colour", () => {
    const t = tableTokensByTheme.dark;
    expect(AVATAR_TINTS.map((tint) => [tint, masterOf(tint), tintColour(t, tint)])).toEqual([
      ["hero", "hero", t.avatarHero],
      ["ally", "ally", t.avatarAlly],
      ["enemy", "enemy", t.avatarEnemy],
      ["location", "location", t.avatarLocation],
      ["objectiveHero", "hero", t.avatarObjective],
      ["objectiveAlly", "ally", t.avatarObjective],
      ["objectiveLocation", "location", t.avatarObjective],
    ]);
  });

  it("keys the images by their colours and the lift, not by the rest of the tokens", () => {
    const dark = tableTokensByTheme.dark;
    expect(tintKey({ ...dark, veil: "solid" })).toBe(tintKey(dark));
    expect(tintKey({ ...dark, avatarEnemy: "#FF0000" })).not.toBe(tintKey(dark));
    expect(new Set(THEMES.map((theme) => tintKey(tableTokensByTheme[theme]))).size).toBe(3);
  });

  it("makes the lift pass white, with an alpha that rises from 0.75", () => {
    const m = liftMatrix();
    expect(m).toHaveLength(20);
    expect(m.slice(0, 15)).toEqual([0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const alpha = (a: number) => Math.min(1, Math.max(0, m[18]! * a + m[19]!));
    expect(alpha(0.75)).toBeCloseTo(0, 5);
    expect(alpha(0.5)).toBe(0);
    expect(alpha(1)).toBeGreaterThan(0.5);
  });
});
