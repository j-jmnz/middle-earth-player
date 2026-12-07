import { describe, expect, it } from "vitest";

import type { HobCard } from "../../sources/hallofbeorn.ts";
import { assertFanMadeCoded, FAN_MADE_SETS } from "./coded.ts";

const card = (set: string): HobCard => ({ Title: "Thruk", CardSet: set, Number: 5 }) as HobCard;

describe("assertFanMadeCoded", () => {
  it("names a fan-made product's card that gets no code, so the build stops", () => {
    const set = [...FAN_MADE_SETS][0] ?? "";
    expect(set).not.toBe("");
    expect(() => assertFanMadeCoded([card(set)], () => null)).toThrow(`${set} Thruk (#5) has no code: add a productCodes rule for the set to data/overrides.json`);
  });

  it("passes a coded fan-made card and a codeless official one", () => {
    const set = [...FAN_MADE_SETS][0] ?? "";
    expect(() => assertFanMadeCoded([card(set)], () => "300005")).not.toThrow();
    expect(() => assertFanMadeCoded([card("Core Set")], () => null)).not.toThrow();
  });
});
