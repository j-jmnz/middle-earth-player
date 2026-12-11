// The body of a post to the Discord server (post.ts): ids and numbers only, the game left out when the switch is off or when the server would refuse its shape.
import { describe, expect, it } from "vitest";

import { postRequest, type SharePost } from "./post.ts";

const ON = { year: 2026, month: 12, day: 10 };
const GAME = { scenarioId: "passage-through-mirkwood", seats: [["01001", "01005", "01004"]], difficulty: "Normal" as const, rounds: 9 };
const FEAT: SharePost = { kind: "feat", id: "the-three-hunters", earnedOn: ON, game: GAME };

describe("postRequest", () => {
  it("sends the feat's id, the day and the game by ids", () => {
    expect(postRequest(FEAT, true)).toEqual({ kind: "feat", id: "the-three-hunters", earnedOn: ON, game: GAME });
  });

  it("sends no game when Show the game is off", () => {
    expect(postRequest(FEAT, false)).toEqual({ kind: "feat", id: "the-three-hunters", earnedOn: ON });
    expect("game" in postRequest(FEAT, false)).toBe(false);
  });

  it("sends no game for a post that has none: a printed achievement and a feat of many games", () => {
    expect(postRequest({ kind: "printed", id: "ered-mithrin.see-no-evil", earnedOn: ON, game: null }, true)).toEqual({ kind: "printed", id: "ered-mithrin.see-no-evil", earnedOn: ON });
  });

  it("keeps two seats and a null difficulty and rounds as they are", () => {
    const game = { scenarioId: "a", seats: [["1"], ["2", "3"]], difficulty: null, rounds: null };
    expect(postRequest({ ...FEAT, game }, true).game).toEqual(game);
  });

  it("leaves out a game the server would refuse: no seat, three seats, an empty seat or five heroes", () => {
    for (const seats of [[], [["1"], ["2"], ["3"]], [["1"], []], [["1", "2", "3", "4", "5"]]]) {
      expect(postRequest({ ...FEAT, game: { ...GAME, seats } }, true), JSON.stringify(seats)).toEqual({ kind: "feat", id: "the-three-hunters", earnedOn: ON });
    }
  });

  it("carries nothing but the five named fields: no name, no text", () => {
    expect(Object.keys(postRequest(FEAT, true)).sort()).toEqual(["earnedOn", "game", "id", "kind"]);
  });
});
