// The rows of the Profile's "In play" block (play-facts.ts): the phase and trait rows are named for what they count and carry no figure of their own.
import { describe, expect, it } from "vitest";

import type { PlayFigures } from "../../../campaign/profile/play-figures";
import { playFacts } from "./play-facts";

const play: PlayFigures = { games: 3, of: 3, enemies: 34, byPhase: [{ phase: "Combat", destroyed: 31 }, { phase: "Quest", destroyed: 3 }], byTrait: [{ trait: "Orc", destroyed: 20 }, { trait: "Goblin", destroyed: 14 }], biggestAttack: 12, explored: 2, largestPush: null, heroesDestroyed: 1, alliesDestroyed: 0, deadliest: [] };

describe("playFacts", () => {
  it("names the phase and trait rows for the enemies they split, and repeats no total", () => {
    const rows = playFacts(play);
    expect(rows[0]).toMatchObject({ id: "enemies", title: "Enemies destroyed", figure: "34" });
    expect(rows[1]).toEqual({ id: "phase", title: "Enemies by phase", line: "Combat 31, Quest 3" });
    expect(rows[2]).toEqual({ id: "trait", title: "Enemies by trait", line: "Orc 20, Goblin 14" });
    expect(rows.filter((row) => /Destroyed by/.test(row.title))).toEqual([]);
  });

  it("leaves a split out when no game kept it", () => {
    expect(playFacts({ ...play, byPhase: [], byTrait: [] }).map((row) => row.id)).toEqual(["enemies", "attack", "explored", "heroes", "allies"]);
  });
});
