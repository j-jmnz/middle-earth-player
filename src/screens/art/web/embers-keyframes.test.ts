import { describe, expect, it } from "vitest";

import { emberDx, emberDy, emberHeading, emberList, type Embers } from "../../../ui/fog/embers";
import { emberRules, moveKeys, REFERENCE_HEIGHT } from "./embers-keyframes";

const scene: Embers = { count: 120, from: { x: [0, 1], y: [0.5, 1] }, rise: 0.45, life: [10, 16], size: [1.2, 2.6], sway: 10, alpha: 0.8, rgb: [[255, 197, 107]], depth: { far: 0.3, near: 0.2 } };

describe("the browser's keyframes", () => {
  const list = emberList(scene);

  it("give a streak the phone's heading at every stop of its climb, the last one too", () => {
    const streaks = list.filter((e) => e.form === "streak");
    expect(streaks.length).toBeGreaterThan(10);
    for (const e of streaks) {
      const keys = moveKeys(e);
      expect(keys.length).toBe(e.path.length / 3);
      keys.forEach((key, row) => {
        const u = row === keys.length - 1 ? 1 - 1e-9 : key.at;
        expect(key.turn).toBeCloseTo(emberHeading(e, u, REFERENCE_HEIGHT), 9);
        expect(Number.isFinite(key.turn)).toBe(true);
      });
    }
  });

  it("put an ember where the phone puts it at every stop", () => {
    for (const e of list) {
      for (const key of moveKeys(e)) {
        const u = Math.min(key.at, 1 - 1e-9);
        expect(key.x).toBeCloseTo(emberDx(e, u), 4);
        expect(key.y).toBeCloseTo(emberDy(e, u), 4);
      }
    }
  });

  it("turn only a streak, and name three rules for each ember", () => {
    for (const e of list) {
      expect(moveKeys(e).every((key) => (key.turn === null) === (e.form !== "streak"))).toBe(true);
      expect(emberRules(e, "x")).toHaveLength(3);
    }
  });
});
