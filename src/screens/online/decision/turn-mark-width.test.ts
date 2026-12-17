// The room the top bar keeps for the turn mark: it never leaves a 667 x 375 phone's rail under its floor or makes the dials scroll with the Chat pill beside it, whatever the other player's name.
import { describe, expect, it } from "vitest";

import { RAIL_FLOOR, SEAT_DIAL, barZones, chatTrail } from "../../../play/chrome/top-bar-layout";
import { trailWidth } from "../watch/marks-width";
import { AWAY_DOT, segmentWidth, turnMarkWidth } from "./turn-mark-width";
import { wordsNow } from "../../../ui/words";

const NAMES = ["Sam", "Gimli", "Aragorn son of Arathorn", "Ò".repeat(40), ""];

describe("the turn mark's width", () => {
  it("holds a segment between its least and its most", () => {
    expect(segmentWidth("")).toBe(40);
    expect(segmentWidth(wordsNow().onDeTurnYou)).toBe(40);
    expect(segmentWidth("Aragorn son of Arathorn")).toBe(76);
  });

  it("grows with the other player's name up to the cap", () => {
    expect(turnMarkWidth(wordsNow().onDeTurnYou, "Sam")).toBeLessThan(turnMarkWidth(wordsNow().onDeTurnYou, "Gimli"));
    expect(turnMarkWidth(wordsNow().onDeTurnYou, "Ò".repeat(40))).toBe(40 + 76 + 4);
  });

  it("leaves a 667 point bar its rail on the screen's middle and both seat dials whole, with the Chat pill and the menu button", () => {
    const bar = 667 - 2 * 8;
    for (const name of NAMES) {
      const trail = trailWidth(false, 0, true, turnMarkWidth(wordsNow().onDeTurnYou, name));
      const zones = barZones(bar, 2 * SEAT_DIAL + 10, 1, bar / 2, trail);
      expect(zones.scroll, name).toBe(false);
      expect(zones.rail, name).toBeGreaterThanOrEqual(RAIL_FLOOR);
    }
  });

  it("adds the away dot and still leaves the rail its floor and the dials whole at 667 points, whatever the name", () => {
    const bar = 667 - 2 * 8;
    expect(turnMarkWidth(wordsNow().onDeTurnYou, "Sam", true)).toBe(turnMarkWidth(wordsNow().onDeTurnYou, "Sam") + AWAY_DOT);
    for (const name of NAMES) {
      const zones = barZones(bar, 2 * SEAT_DIAL + 10, 1, bar / 2, trailWidth(false, 0, true, turnMarkWidth(wordsNow().onDeTurnYou, name, true)));
      expect(zones.scroll, name).toBe(false);
      expect(zones.rail, name).toBeGreaterThanOrEqual(RAIL_FLOOR);
    }
  });

  it("keeps the same width at Large text for the rail floor too", () => {
    const bar = 844 - 2 * 8 - 2 * 47;
    const zones = barZones(bar, 2 * SEAT_DIAL + 10, 1, bar / 2, trailWidth(false, 0, true, turnMarkWidth(wordsNow().onDeTurnYou, "Aragorn son of Arathorn")));
    expect(zones.rail).toBeGreaterThanOrEqual(RAIL_FLOOR);
    expect(chatTrail(1)).toBe(68);
  });
});
