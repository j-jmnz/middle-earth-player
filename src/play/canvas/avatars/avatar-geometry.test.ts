// Where an avatar's parts stand (avatar-geometry.ts): the opening and portrait box in the frame's box, the crop that fills the portrait box, the picture
// box the table decodes, the strip's cells, the badge and diamond spots and the faded-state matrices.
import { describe, expect, it } from "vitest";

import { AVATAR_FRAMES, AVATAR_KINDS, frameAspect } from "../../../ui/art/avatar-frames.ts";
import { portraitOf } from "../../../ui/art/portrait.ts";
import { artBoxOf, avatarPictureBox, markScale, FRAME_SPAN, badgeSpots, badgeWidth, diamondPlan, hitPointsRoom, shadowDisc, stripRoom, glowOf, greyMatrix, marksOpacity, openingOf, portraitPlacement, stripCentre, stripPlan, wordSpots, STRIP } from "./avatar-geometry.ts";

const box = (kind: (typeof AVATAR_KINDS)[number], w: number) => ({ x: 10, y: 20, w, h: w / frameAspect(kind) });

describe("the opening and the portrait box", () => {
  it.each(AVATAR_KINDS)("the %s opening is the master's record scaled to the box, and the portrait box grows it on every side", (kind) => {
    const b = box(kind, 50);
    const o = openingOf(kind, b);
    const rec = AVATAR_FRAMES[kind].opening;
    expect(o.w).toBeCloseTo(rec.w * b.w);
    expect(o.x + o.w / 2).toBeCloseTo(b.x + rec.cx * b.w);
    expect(o.y + o.h / 2).toBeCloseTo(b.y + rec.cy * b.h);
    const art = artBoxOf(kind, b);
    expect(art.x).toBeLessThan(o.x);
    expect(art.x + art.w).toBeGreaterThan(o.x + o.w);
    expect(art.y).toBeLessThan(o.y);
    expect(art.y + art.h).toBeGreaterThan(o.y + o.h);
  });

  it("the strip hangs from the master's anchor", () => {
    const b = box("hero", 60);
    const at = stripCentre("hero", b);
    expect(at.x).toBeCloseTo(b.x + AVATAR_FRAMES.hero.strip.x * b.w);
    expect(at.y).toBeCloseTo(b.y + AVATAR_FRAMES.hero.strip.y * b.h);
  });
});

describe("the portrait", () => {
  const cases = [
    ["hero", "hero"],
    ["ally", "ally"],
    ["enemy", "enemy"],
    ["location", "location"],
    ["hero", "objective"],
    ["hero", "ship-objective"],
  ] as const;
  it.each(cases)("a %s frame's portrait box lies inside the picture drawn from a %s card", (kind, type) => {
    const portrait = portraitOf("x", type);
    if (!portrait) throw new Error("no portrait");
    const art = artBoxOf(kind, box(kind, 50));
    // A picture of any size and shape: the packed 853 x 1200 one and the ship objective's 719 x 1020.
    for (const picture of [{ width: 853, height: 1200 }, { width: 719, height: 1020 }]) {
      const placed = portraitPlacement(art, picture, portrait.region, portrait.focus);
      expect(placed.x).toBeLessThanOrEqual(art.x + 1e-6);
      expect(placed.y).toBeLessThanOrEqual(art.y + 1e-6);
      expect(placed.x + placed.w).toBeGreaterThanOrEqual(art.x + art.w - 1e-6);
      expect(placed.y + placed.h).toBeGreaterThanOrEqual(art.y + art.h - 1e-6);
      expect(placed.w / placed.h).toBeCloseTo(picture.width / picture.height);
    }
  });

  it("the table decodes the picture at the crop's scale: the box's width over the region's, or more when the region's height decides the crop", () => {
    const portrait = portraitOf("x", "hero");
    if (!portrait) throw new Error("no portrait");
    const b = box("hero", 57);
    const decoded = avatarPictureBox("hero", b, portrait.region, portrait.focus);
    expect(decoded.w / decoded.h).toBeCloseTo(853 / 1200);
    expect(decoded.w).toBeGreaterThanOrEqual(artBoxOf("hero", { x: 0, y: 0, w: b.w, h: b.h }).w / portrait.region.w - 1e-6);
    expect(decoded.w).toBeLessThan(75);
  });
});

describe("the strip and the badges", () => {
  it("lays each cell out left to right with the size's gap and padding", () => {
    const plan = stripPlan("full", [5, 5, 5], 1);
    const m = STRIP.full;
    expect(plan.height).toBe(14);
    expect(plan.cells[0]?.icon).toBe(m.pad);
    expect(plan.cells[0]?.text).toBe(m.pad + m.icon + m.inner);
    expect(plan.cells[1]?.icon).toBe(m.pad + m.icon + m.inner + 5 + m.gap);
    expect(plan.width).toBe(2 * m.pad + 3 * (m.icon + m.inner + 5) + 2 * m.gap);
  });

  it("the small strip is narrower for the same numbers, and scales with the UI scale", () => {
    const widths = [6, 6, 6];
    expect(stripPlan("small", widths, 1).width).toBeLessThan(stripPlan("full", widths, 1).width);
    expect(stripPlan("full", [0], 2).height).toBe(28);
  });

  it("puts the sphere at the top left, hit points at the top right and the foot badge at the left of the portrait box, each on the opening's circle", () => {
    const art = artBoxOf("hero", box("hero", 57));
    const spot = badgeSpots(art, 1);
    expect(spot.sphere.x).toBeLessThan(art.x + art.w / 2);
    expect(spot.hitPoints.x).toBeGreaterThan(art.x + art.w / 2);
    expect(spot.foot.y).toBeGreaterThan(art.y + art.h / 2 - 14);
    expect(spot.foot.x).toBeLessThan(art.x + art.w / 2);
    // The sphere's centre is on the circle's upper left, inside the box's corner.
    const rx = art.w / 2;
    const centre = { x: spot.sphere.x + 7, y: spot.sphere.y + 7 };
    expect(Math.hypot((centre.x - (art.x + rx)) / rx, (centre.y - (art.y + art.h / 2)) / (art.h / 2))).toBeCloseTo(1, 5);
    expect(badgeWidth(8, 6, 1)).toBe(2 + 8 + 1.5 + 6 + 3);
  });

  it("keeps the foot badge, the shadow disc, the hit points and the sphere clear of each other and of the strip, on every frame at every scale", () => {
    for (const kind of AVATAR_KINDS) {
      for (const s of [0.85, 1, 1.3]) {
        const b = box(kind, 54 * s);
        const art = artBoxOf(kind, b);
        const shape = AVATAR_FRAMES[kind].opening.shape;
        const strip = stripRoom(stripCentre(kind, b), "full", [5.7 * s, 5.7 * s, 5.7 * s], s);
        const spot = badgeSpots(art, s, shape, strip);
        const rooms: Record<string, { x: number; y: number; w: number; h: number }> = {
          foot: { ...spot.foot, w: badgeWidth(11, 5.7 * s, s), h: 14 * s },
          hitPoints: hitPointsRoom(art, 5.7 * s, s, shape),
          sphere: { ...spot.sphere, w: 14 * s, h: 14 * s },
          strip,
        };
        const disc = shadowDisc(art, spot.foot, s, shape);
        rooms.disc = { x: disc.x - disc.r, y: disc.y - disc.r, w: 2 * disc.r, h: 2 * disc.r };
        const apart = (a: { x: number; y: number; w: number; h: number }, c: { x: number; y: number; w: number; h: number }) => a.x + a.w <= c.x + 0.01 || c.x + c.w <= a.x + 0.01 || a.y + a.h <= c.y + 0.01 || c.y + c.h <= a.y + 0.01;
        for (const [one, other] of ([["foot", "strip"], ["foot", "disc"], ["foot", "hitPoints"], ["hitPoints", "strip"], ["sphere", "disc"], ["sphere", "foot"]] as const).map(([a, c]) => [a as string, c as string])) {
          // The shadow disc and the foot badge stand together on an enemy in staging only; a sphere stands on a player card only.
          if ((one === "sphere" && (kind === "enemy" || kind === "location")) || ((one === "disc" || other === "disc") && kind !== "enemy")) continue;
          expect(apart(rooms[one] as never, rooms[other] as never), `${kind} @${s}: ${one} and ${other}`).toBe(true);
        }
      }
    }
  });

  it("stacks the diamonds up the lower right of the arc, each clear of the hit points badge and the strip, and counts what is past three or does not fit", () => {
    for (const kind of AVATAR_KINDS) {
      for (const s of [0.85, 1, 1.3]) {
        const b = box(kind, 57 * s);
        const art = artBoxOf(kind, b);
        const avoid = [hitPointsRoom(art, 2 * 5.7 * s, s), stripRoom(stripCentre(kind, b), "full", [5.7 * s, 5.7 * s, 5.7 * s], s)];
        const plan = diamondPlan(art, 5, avoid, s);
        expect(plan.spots.length).toBeLessThanOrEqual(3);
        expect(plan.more).toBe(5 - plan.spots.length);
        expect(plan.spots.length).toBeGreaterThan(0);
        plan.spots.forEach((spot, i) => {
          if (i > 0) expect(spot.y).toBeLessThan((plan.spots[i - 1] ?? spot).y);
          for (const room of avoid) {
            const dx = Math.max(room.x - spot.x, 0, spot.x - (room.x + room.w));
            const dy = Math.max(room.y - spot.y, 0, spot.y - (room.y + room.h));
            expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(7.2 * s);
          }
        });
      }
    }
    const art = artBoxOf("ally", box("ally", 50));
    expect(diamondPlan(art, 2, [], 1)).toMatchObject({ more: 0 });
    expect(diamondPlan(art, 2, [], 1).spots).toHaveLength(2);
    expect(diamondPlan(art, 5, [], 1)).toMatchObject({ more: 2 });
    expect(diamondPlan(art, 0, [], 1).spots).toHaveLength(0);
  });

  it("puts the shadow disc at the lower left, above the foot badge when it has one", () => {
    const art = artBoxOf("enemy", box("enemy", 50));
    const plain = shadowDisc(art, null, 1);
    const raised = shadowDisc(art, badgeSpots(art, 1).foot, 1);
    expect(plain.x).toBeLessThan(art.x + art.w / 2);
    expect(raised.y).toBeLessThan(plain.y);
    expect(raised.y + raised.r).toBeLessThanOrEqual(badgeSpots(art, 1).foot.y + 0.01);
  });
});

describe("the word badges", () => {
  const art = { x: 0, y: 0, w: 60, h: 60 };

  it("stand one under the other at the portrait's top, clear of the hit points badge's line", () => {
    const line = badgeSpots(art, 1).hitPoints.y;
    const [first, second] = wordSpots(art, [34, 40], 1, "round");
    expect(first!.x).toBe(13);
    expect(second!.y - first!.y).toBe(15);
    expect(second!.y + 14).toBeLessThanOrEqual(line);
  });
});

describe("the marks' scale", () => {
  it("is the UI scale on a phone's frames and grows with the frame once it passes them, up to 1.6 times", () => {
    expect(markScale(54, 1)).toBe(1);
    expect(markScale(67, 1)).toBe(1);
    expect(markScale(120, 1)).toBeCloseTo(120 / 84, 5);
    expect(markScale(400, 1)).toBe(1.6);
    expect(markScale(100, 1.3)).toBe(1.3);
    expect(FRAME_SPAN.hero).toBe(1.41);
  });
});

describe("the glow and the faded states", () => {
  it("the glow stands clear of the frame and of the portrait box on every side", () => {
    const b = box("ally", 50);
    const art = artBoxOf("ally", b);
    const g = glowOf(b, art, 1);
    expect(g.cx - g.rx).toBeLessThanOrEqual(Math.min(b.x - 5, art.x - 9) + 1e-9);
    expect(g.cx + g.rx).toBeGreaterThanOrEqual(Math.max(b.x + b.w + 5, art.x + art.w + 9) - 1e-9);
    expect(g.cy - g.ry).toBeLessThanOrEqual(b.y - 5);
  });

  it("a grey matrix with no colour kept gives every channel the same luminance", () => {
    const m = greyMatrix(0, 0.5, 1);
    expect(m.slice(0, 3)).toEqual(m.slice(5, 8));
    expect(m.slice(0, 3)).toEqual(m.slice(10, 13));
    expect(m[18]).toBe(1);
    expect(greyMatrix(1, 1, 1)).toEqual([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0]);
  });

  it("fades the marks a step in a faded state and as much as a card's under a pick's veil", () => {
    expect(marksOpacity(false, false)).toBe(1);
    expect(marksOpacity(true, false)).toBeLessThan(1);
    expect(marksOpacity(false, true)).toBe(0.55);
  });
});
