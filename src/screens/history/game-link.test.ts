// A History card's route (game-link.ts): Play again keeps a progression's tag only while the progression exists.
import { describe, expect, it } from "vitest";

import type { ListedStandalone } from "../../campaign/standalone";
import { gameLink } from "./game-link";

const game = (progression?: { id: string; step: string }): ListedStandalone =>
  ({ id: "g1", campaignId: "c", scenarioId: "a1", seatCount: 1, active: null, result: null, loadout: { scenarioId: "a1", difficulty: "Normal", seats: [], ringBearer: null, ...(progression ? { progression } : {}) } }) as unknown as ListedStandalone;

describe("a History card's route", () => {
  it("passes the progression to Play again while the player has it", () => {
    expect(gameLink(game({ id: "p1", step: "a" }), "again", () => true)).toEqual({ pathname: "/standalone/briefing/[scenarioId]", params: { scenarioId: "a1", from: "g1", progression: "p1" } });
  });

  it("plays an ordinary standalone game again once the progression is deleted, and for a game with no tag", () => {
    const plain = { pathname: "/standalone/briefing/[scenarioId]", params: { scenarioId: "a1", from: "g1" } };
    expect(gameLink(game({ id: "p1", step: "a" }), "again", () => false)).toEqual(plain);
    expect(gameLink(game(), "again", () => true)).toEqual(plain);
  });

  it("opens the table and the outcome of a game as they were", () => {
    expect(gameLink(game({ id: "p1", step: "a" }), "table", () => false)).toEqual({ pathname: "/standalone/table/[gameId]", params: { gameId: "g1" } });
    expect(gameLink(game(), "outcome", () => false)).toEqual({ pathname: "/standalone/outcome/[gameId]", params: { gameId: "g1" } });
  });
});
