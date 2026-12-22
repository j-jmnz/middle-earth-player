import { describe, expect, it } from "vitest";

import type { AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import type { SlotNumbers } from "../../cards/card-effects.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { bandedKey, bandPlan, besideBand, litStat } from "./stat-band.ts";

const stats = (names: readonly string[]) => ({ stats: names.map((stat) => ({ stat, printed: 1, current: 1 })) }) as unknown as AvatarStats;

describe("bandPlan", () => {
  it.each([41, 47, 60, 90])("keeps every number inside a band %d points wide, clear of the next stat", (width) => {
    for (const texts of [[6, 6, 6], [6, 6], [12, 6, 6]]) {
      const { cells, iconSize } = bandPlan(texts, width, 0.875);
      cells.forEach((cell, i) => {
        expect(cell.icon).toBeGreaterThanOrEqual(0);
        expect(cell.text).toBeCloseTo(cell.icon + (iconSize > 0 ? iconSize + 0.5 : 0));
        expect(cell.icon + cell.width).toBeLessThanOrEqual((cells[i + 1]?.icon ?? width) + 0.001);
      });
    }
  });

  it("shrinks the icons on a narrow card, and drops them when the numbers fill it", () => {
    expect(bandPlan([6, 6, 6], 90, 1).iconSize).toBe(8);
    const narrow = bandPlan([6, 6, 6], 41, 0.875).iconSize;
    expect(narrow).toBeGreaterThanOrEqual(4.4);
    expect(narrow).toBeLessThan(8 * 0.875);
    expect(bandPlan([12, 12, 6], 41, 0.875).iconSize).toBe(0);
  });
});

describe("besideBand", () => {
  const info = { willpower: 3, commitStat: "willpower", effects: { stats: [{ stat: "attack", delta: 1 }, { stat: "threat", delta: 2 }] } } as unknown as SlotNumbers;

  it("leaves out the pills whose number the band says, and keeps the others", () => {
    const beside = besideBand(info, stats(["willpower", "attack", "defense"]));
    expect(beside.willpower).toBeNull();
    expect(beside.effects.stats).toEqual([{ stat: "threat", delta: 2 }]);
  });

  it("keeps the committed number when the band does not show that stat", () => {
    expect(besideBand(info, stats(["threat"])).willpower).toBe(3);
  });
});

describe("litStat", () => {
  const info = (combat: SlotNumbers["combat"]) => ({ combat, commitStat: "willpower", willpower: null, effects: { stats: [] } }) as unknown as SlotNumbers;

  it("lights the number that counts now, in place of its pill", () => {
    const enemy = { ...stats(["threat", "attack", "defense"]), committed: false, commitStat: "willpower" } as AvatarStats;
    expect(litStat(info({ stat: "attack", value: 3 }), enemy)).toBe("attack");
    expect(besideBand(info({ stat: "attack", value: 3 }), enemy).combat).toBeNull();
    expect(litStat(info(null), enemy)).toBeNull();
    expect(litStat(info(null), { ...enemy, committed: true })).toBe("willpower");
  });
});

describe("bandedKey", () => {
  it("names the cards with a stat to show", () => {
    const game = { cards: { a: {}, b: {}, c: {} } } as unknown as ScenarioState;
    expect(bandedKey(game, (_, id) => (id === "a" ? stats(["threat"]) : id === "b" ? stats([]) : null))).toBe("a");
  });
});
