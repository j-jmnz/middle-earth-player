// The fog's shared data (src/ui/fog/fog.ts): a layer's mask, as the native and web backdrops and the combat spotlight draw it.
import { describe, expect, it } from "vitest";

import { banks, DRIFT_HZ, driftLoop, fogGroups, gritVeil, gritVeilMatrix, layerBox, maskStops, type FogLayer, type FogSet, type FogTexture } from "./fog.ts";

describe("a fog layer's mask", () => {
  it("fades out from the middle (opaque to 10% of the radius, gone at 85%) unless inverted", () => {
    expect(maskStops(undefined)).toEqual({ positions: [0.1, 0.85], alphas: [1, 0] });
    expect(maskStops(false)).toEqual({ positions: [0.1, 0.85], alphas: [1, 0] });
  });

  it("inverted, is clear to 30% of the radius and full at the rim and beyond", () => {
    expect(maskStops(true)).toEqual({ positions: [0.3, 1], alphas: [0, 1] });
  });
});

describe("banks", () => {
  const set = { haze: { seed: 1 }, bank: { seed: 2 }, crest: { seed: 3 } } as unknown as FogSet;
  const mask = { cx: 0.5, cy: 0.5, rx: 0.4, ry: 0.3 };

  it("is the haze, the bank and the crest in one mask, at 0.6, 1 and 0.7 of the opacity", () => {
    expect(banks(set, 0.5, mask)).toEqual([
      { texture: set.haze, opacity: 0.3, mask },
      { texture: set.bank, opacity: 0.5, mask },
      { texture: set.crest, opacity: 0.35, mask },
    ]);
  });

  it("marks every layer inverted when asked, and none otherwise", () => {
    expect(banks(set, 1, mask, true).every((layer) => layer.invert === true)).toBe(true);
    expect(banks(set, 1, mask).some((layer) => "invert" in layer)).toBe(false);
  });
});

describe("the box a layer draws in", () => {
  const texture = {} as FogLayer["texture"];
  const layer = (mask: FogLayer["mask"], invert?: boolean): FogLayer => ({ texture, opacity: 1, mask, ...(invert ? { invert } : {}) });

  it("is the ellipse's bounds where its mask is gone (85% of the radii), rounded out a point, inside the screen", () => {
    // Centre (200, 100), radii 80 × 50 points: gone at 68 × 42.5.
    expect(layerBox(layer({ cx: 0.5, cy: 0.25, rx: 0.2, ry: 0.125 }), 400, 400)).toEqual({ x: 131, y: 56, width: 138, height: 88 });
    // Past the top left, it is cut at the screen's edge.
    expect(layerBox(layer({ cx: 0, cy: 0, rx: 0.5, ry: 0.5 }), 400, 400)).toEqual({ x: 0, y: 0, width: 171, height: 171 });
  });

  it("is the whole screen for a layer with no mask or an inverted one", () => {
    expect(layerBox(layer(null), 390, 844)).toEqual({ x: 0, y: 0, width: 390, height: 844 });
    expect(layerBox(layer({ cx: 0.5, cy: 0.5, rx: 0.2, ry: 0.2 }, true), 390, 844)).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  });
});

describe("fog groups", () => {
  const texture = (seed: number, drift: number, width: number): FogTexture => ({ freq: [0.01, 0.01], octaves: 2, seed, rgb: [1, 2, 3], gain: 1, bias: 0, tile: [width, 900], drift });
  const haze = texture(1, 2, 1200);
  const bank = texture(2, 5, 900);
  const crest = { ...bank, offset: [0, -3] as const };
  const mask = { cx: 0.5, cy: 0.5, rx: 0.4, ry: 0.3 };

  it("draws a bank as one group, each layer at its opacity, its bank and crest on one mover", () => {
    const groups = fogGroups(banks({ haze, bank, crest }, 0.8, mask));
    expect(groups).toHaveLength(1);
    expect(groups[0]?.mask).toBe(mask);
    expect(groups[0]?.movers.map((mover) => [mover.drift, mover.span, mover.parts.map((part) => part.texture)])).toEqual([
      [2, 1200, [haze]],
      [5, 900, [bank, crest]],
    ]);
    const opacities = groups[0]?.movers.flatMap((mover) => mover.parts.map((part) => part.opacity)) ?? [];
    expect(opacities[0]).toBeCloseTo(0.48);
    expect(opacities[1]).toBe(0.8);
    expect(opacities[2]).toBeCloseTo(0.56);
  });

  it("keeps apart layers with another mask, an inverted mask or no mask", () => {
    const other = { ...mask };
    const set = { haze, bank, crest };
    expect(fogGroups([...banks(set, 0.8, mask), ...banks(set, 0.4, other)])).toHaveLength(2);
    expect(fogGroups([...banks(set, 0.8, mask), ...banks(set, 0.8, mask, true)])).toHaveLength(2);
    expect(fogGroups([
      { texture: haze, opacity: 1, mask: null },
      { texture: bank, opacity: 1, mask: null },
    ])).toHaveLength(2);
  });
});

describe("a drift loop", () => {
  it("is a whole count of steps, each 1 / DRIFT_HZ long, near the drift's own speed", () => {
    for (const [span, drift, rate] of [[900, 5, 1], [1200, 2, 0.5], [1000, -4, 0.5], [1200, -1.7, 1]] as const) {
      const loop = driftLoop(span, drift, rate);
      expect(Number.isInteger(loop.steps)).toBe(true);
      expect(loop.seconds).toBeCloseTo(loop.steps / DRIFT_HZ);
      expect(Math.abs(loop.seconds - span / Math.abs(drift) / rate)).toBeLessThanOrEqual(0.5 / DRIFT_HZ);
    }
  });
});

describe("the grit as a veil", () => {
  // Overlay under a half and multiply, each at the grit's opacity, as the one canvas blended them.
  const overlay = (scene: number, noise: number, opacity: number) => scene + opacity * (2 * scene * noise - scene);
  const multiply = (scene: number, noise: number, opacity: number) => scene + opacity * (scene * noise - scene);
  const veiled = (scene: number, noise: number, veil: { lift: number; alpha: number }) => scene * veil.lift * (1 - veil.alpha * (1 - noise));

  it("gives the overlaid grit of a dark scene", () => {
    const veil = gritVeil({ opacity: 0.18, blend: "overlay" });
    for (const scene of [0, 0.1, 0.4]) for (const noise of [0, 0.3, 0.5, 1]) expect(veiled(scene, noise, veil)).toBeCloseTo(overlay(scene, noise, 0.18));
  });

  it("gives the multiplied grit with no lift", () => {
    const veil = gritVeil({ opacity: 0.14, blend: "multiply" });
    expect(veil.lift).toBe(1);
    for (const scene of [0.2, 0.9]) for (const noise of [0, 0.5, 1]) expect(veiled(scene, noise, veil)).toBeCloseTo(multiply(scene, noise, 0.14));
  });

  it("is black whose alpha falls with the noise's red", () => {
    expect(gritVeilMatrix(0.3)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -0.3, 0, 0, 0, 0.3]);
  });
});
