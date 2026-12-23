// The card's words (the eyebrow, the date, the fan-made mark, the game line).
import { describe, expect, it } from "vitest";
import { SHARE_WORDS, dateLine, eyebrowOf, gameLine, markedName, modeLine, seatLines } from "./fields.ts";
import { EARNED_ON, FEAT, FEAT_NO_GAME, GAME, PRINTED, TWO_SEATS } from "./samples.ts";

describe("share fields", () => {
  it("writes a feat's eyebrow with its tier or family", () => {
    expect(eyebrowOf(FEAT)).toBe("SILVER FEAT · EARNED");
    expect(eyebrowOf(FEAT_NO_GAME)).toBe("SLAYER FEAT · EARNED");
    expect(SHARE_WORDS.featEyebrow).toBe("FEAT · EARNED");
  });

  it("writes a printed achievement's eyebrow with its list and never the word feat", () => {
    expect(eyebrowOf(PRINTED)).toBe("ACHIEVEMENT · HERO ACHIEVEMENTS · THE HOBBIT");
    expect(eyebrowOf({ ...PRINTED, campaign: null })).toBe("ACHIEVEMENT · HERO ACHIEVEMENTS");
    expect(eyebrowOf(PRINTED)).not.toMatch(/\bfeat\b/i);
  });

  it("writes the day it is given as day, month name and year", () => {
    expect(dateLine(EARNED_ON)).toBe("10 December 2026");
    expect(dateLine({ year: 2027, month: 1, day: 1 })).toBe("1 January 2027");
    expect(dateLine({ year: 2026, month: 2, day: 28 })).toBe("28 February 2026");
  });

  it("marks a fan-made name with the word and nothing else", () => {
    expect(markedName({ name: "Elfhelm", fanMade: true })).toBe("Elfhelm (fan-made)");
    expect(markedName({ name: "Elfhelm", fanMade: false })).toBe("Elfhelm");
  });

  it("writes the game on one line and the heroes a line a seat", () => {
    expect(gameLine(GAME)).toBe("Passage Through Mirkwood · True solo · Normal · 9 rounds");
    expect(seatLines(GAME)).toEqual(["Aragorn · Legolas · Gimli"]);
    const two = TWO_SEATS.game;
    if (!two) throw new Error("sample has a game");
    expect(seatLines(two)).toHaveLength(2);
    expect(gameLine(two).startsWith("The Long Dark Road Through the Mountains of Shadow and Beyond (fan-made) · Two-handed")).toBe(true);
    expect(seatLines(two)[0]).toContain("Elfhelm of Rohan (fan-made)");
  });

  it("leaves the rounds out when there are none and says one round in the singular", () => {
    expect(modeLine({ ...GAME, rounds: null })).toBe("True solo · Normal");
    expect(modeLine({ ...GAME, rounds: 1 })).toBe("True solo · Normal · 1 round");
  });

  it("names a house rule number and marks it, in the singular for one", () => {
    expect(modeLine({ ...GAME, difficulty: "Easy", startingResources: 3 })).toBe("True solo · Easy, 3 resources each · House rule · 9 rounds");
    expect(modeLine({ ...GAME, startingResources: 1 })).toBe("True solo · Normal, 1 resource each · House rule · 9 rounds");
    expect(modeLine(GAME)).toBe("True solo · Normal · 9 rounds");
    expect(modeLine({ ...GAME, progression: true })).toBe("True solo · Normal · Progression · 9 rounds");
  });
});
