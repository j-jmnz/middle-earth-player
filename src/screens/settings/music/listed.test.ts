import { describe, expect, it } from "vitest";

import { PLAYABLE_SCENARIOS } from "../../../campaign/playable";
import { musicBoxes, musicBoxOf, ownScenarios } from "./listed";

const official = musicBoxes(false);
const all = musicBoxes(true);
const ids = (boxes: typeof all) => boxes.flatMap(({ playable }) => playable.map(({ id }) => id));

describe("the scenarios Music by scenario lists", () => {
  it("lists every scenario the app deals once, with the fan-made boxes last", () => {
    expect([...ids(all)].sort()).toEqual([...PLAYABLE_SCENARIOS].sort());
    const fanMade = all.map(({ box }) => box.publisher != null);
    expect(fanMade).toEqual([...fanMade].sort((a, b) => Number(a) - Number(b)));
    expect(fanMade).toContain(true);
  });

  it("leaves out fan-made scenarios, their choices and their links where the app does not show them", () => {
    const choices = { "ambush-at-erelas": { calm: "shire" }, "helms-deep": { fight: "moria" } } as const;
    expect(official.every(({ box }) => box.publisher == null)).toBe(true);
    expect(ownScenarios(choices, official)).toEqual([{ id: "helms-deep", fanMade: false }]);
    expect(ownScenarios(choices, all)).toEqual([{ id: "helms-deep", fanMade: false }, { id: "ambush-at-erelas", fanMade: true }]);
    expect(musicBoxOf("ambush-at-erelas", official)).toBeUndefined();
    expect(musicBoxOf("ambush-at-erelas", all)?.publisher).toBe("alep");
  });
});
