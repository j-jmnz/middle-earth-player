import { describe, expect, it } from "vitest";

import { spawn } from "../../rules/core/zones.ts";
import { updateCard, withSeat } from "../../rules/core/state.ts";
import { castOf, otherSeat, playerSeats } from "./other-player.ts";
import { twoHanded } from "./seat-fixture.ts";

const { state, ctx, seats } = twoHanded();
const local = { mySeat: null, spectating: false };

describe("the other player (issue 758)", () => {
  it("is the seat that is not asked, in a local game of two", () => {
    expect(otherSeat(state, local)).toBe(1);
    expect(otherSeat({ ...state, activeSeat: 1 }, local)).toBe(0);
    expect(playerSeats(state, local)).toEqual([0, 1]);
  });

  it("is nobody online, for a spectator, in a solo game and with a third player's seat", () => {
    expect(otherSeat(state, { mySeat: 0, spectating: false })).toBeNull();
    expect(otherSeat(state, { mySeat: null, spectating: true })).toBeNull();
    expect(otherSeat({ ...state, seatCount: 1 }, local)).toBeNull();
    expect(otherSeat({ ...state, seatCount: 3 }, local)).toBeNull();
  });

  it("is nobody while the Bree-landers' seat is asked, and leaves that seat out of the two", () => {
    const three = { ...state, seatCount: 3 as const, ally: 2 };
    expect(otherSeat(three, local)).toBe(1);
    expect(otherSeat({ ...three, activeSeat: 2 }, local)).toBeNull();
    expect(otherSeat({ ...state, ally: 1 }, local)).toBeNull();
  });

  it("is nobody once that player is out, and the two seats stay", () => {
    const out = withSeat(state, 1, { ...state.seats[1], eliminated: true });
    expect(otherSeat(out, local)).toBeNull();
    expect(playerSeats(out, local)).toEqual([0, 1]);
  });
});

describe("the cards of the window", () => {
  it("are the engaged enemies and the characters, heroes first, with no attachment", () => {
    const ally = spawn(state, "ally", { zone: "play", seat: 1 });
    const held = spawn(ally.state, "ally", { zone: "play", seat: 1 });
    const game = updateCard(held.state, held.id, { host: seats[1].hero });
    expect(castOf(game, ctx, 1)).toEqual({ enemies: seats[1].engaged, characters: [seats[1].hero, ally.id] });
    expect(castOf(state, ctx, 0)).toEqual({ enemies: [], characters: [seats[0].hero] });
    expect(castOf(state, ctx, 5)).toEqual({ enemies: [], characters: [] });
  });
});
