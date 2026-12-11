// The copy text of a share.
import { describe, expect, it } from "vitest";
import { shareText } from "./text.ts";
import { FEAT, FEAT_NO_GAME, LONG_NAME, PRINTED, TWO_SEATS } from "./samples.ts";

describe("shareText", () => {
  it("writes a feat with its game, heroes and the app's line", () => {
    expect(shareText(FEAT)).toBe(
      [
        "The Three Hunters · Silver feat",
        "Win with Aragorn, Legolas and Gimli among your heroes.",
        "Passage Through Mirkwood · True solo · Normal · 9 rounds",
        "Heroes: Aragorn · Legolas · Gimli",
        "10 December 2026",
        "Middle-Earth Player · ringsplayer.app",
      ].join("\n"),
    );
  });

  it("leaves the game lines out when there is no game", () => {
    expect(shareText(FEAT_NO_GAME)).toBe(
      ["Spider Slayer · Slayer feat", FEAT_NO_GAME.condition, "10 December 2026", "Middle-Earth Player · ringsplayer.app"].join("\n"),
    );
  });

  it("names a printed achievement's list and never calls it a feat", () => {
    const text = shareText(PRINTED);
    expect(text.split("\n")[0]).toBe("Dragon's Bane · Hero achievements (The Hobbit) achievement");
    expect(text).not.toMatch(/\bfeat\b/i);
  });

  it("writes seats apart and marks fan-made names", () => {
    const lines = shareText(TWO_SEATS).split("\n");
    expect(lines[3]).toMatch(/^Heroes: .* \/ .*$/);
    expect(lines[3]).toContain("Elfhelm of Rohan (fan-made)");
    expect(lines[2]).toContain("(fan-made) · Two-handed · Nightmare · 12 rounds");
  });

  it("puts the date before the app's line, on a printed achievement too", () => {
    const lines = shareText(PRINTED).split("\n");
    expect(lines.slice(-2)).toEqual(["10 December 2026", "Middle-Earth Player · ringsplayer.app"]);
  });

  it("keeps a long name whole", () => {
    expect(shareText(LONG_NAME).split("\n")[0]).toContain("Returned Unharmed to the Shire");
  });
});
