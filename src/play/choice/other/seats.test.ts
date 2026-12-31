import { describe, expect, it } from "vitest";

import { DEAD_SUFFIX } from "../../../rules/core/derived-card.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { updateCard, withSeat } from "../../../rules/core/state.ts";
import { bothSeats, castOf, otherSeat, playerSeats, windowStat } from "./seats.ts";
import { twoHanded } from "../../store/seat-fixture.ts";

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

describe("the two players the table shows side by side (issue 758)", () => {
  it("are both seats of a local two-handed game, whoever is asked, and a player who is out keeps their half", () => {
    expect(bothSeats(state, local)).toEqual([0, 1]);
    expect(bothSeats({ ...state, activeSeat: 1 }, local)).toEqual([0, 1]);
    expect(bothSeats(withSeat(state, 1, { ...state.seats[1], eliminated: true }), local)).toEqual([0, 1]);
  });

  it("are nobody online, for a spectator, in a solo game, with a third seat at the table and once each player has a staging area", () => {
    expect(bothSeats(state, { mySeat: 0, spectating: false })).toBeNull();
    expect(bothSeats(state, { mySeat: null, spectating: true })).toBeNull();
    expect(bothSeats({ ...state, seatCount: 1 }, local)).toBeNull();
    expect(bothSeats({ ...state, seatCount: 3, ally: 2 }, local)).toBeNull();
    expect(bothSeats({ ...state, separate: true }, local)).toBeNull();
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

describe("the number on a card of the window", () => {
  const [wolf = ""] = seats[1].engaged;

  it("is an enemy's Attack and a character's Defense", () => {
    expect(windowStat(state, ctx, wolf, true)).toBe(1);
    expect(windowStat(state, ctx, seats[1].hero, false)).toBe(modifiedStat(state, state.cards[seats[1].hero]!, "defense", ctx.cards));
  });

  it("is told for a facedown Reanimated Dead, whose owner knows it, and for no other facedown card", () => {
    const down = updateCard(state, wolf, { face: "down" });
    expect(windowStat(down, ctx, wolf, true)).toBeNull();
    const dead = updateCard(down, wolf, { code: `ally${DEAD_SUFFIX}` });
    expect(windowStat(dead, ctx, wolf, true)).toBe(modifiedStat(dead, dead.cards[wolf]!, "attack", ctx.cards));
  });
});
