// What the table says without typing, read from the room's picture (src/screens/online/chat/talk.ts; docs/online-chat-duties.md, Fixed phrases).
import { describe, expect, it } from "vitest";

import type { RoomView } from "../../../campaign/online/protocol";
import { freeNote, talkOf } from "./talk";
import { freeAsked, freeWaiting } from "./words";
import { wordsNow } from "../../../ui/words";

const seat = (n: 0 | 1) => ({ seat: n, publicId: `player${n}000000`, displayName: n === 0 ? "Aragorn" : "Gimli", ready: false, hasDeck: false, face: null, connected: true });
const room = (patch: Partial<RoomView>): RoomView => ({ code: "AAAAAAAAAAAAAAAAAAAAAA", phase: "lobby", scenarioId: "a-journey-to-rhosgobel", difficulty: "Normal", isPublic: false, options: { openHands: false, spectators: false }, seats: [seat(0), seat(1)], spectators: 0, stamp: { engine: 1, world: null }, last: 0, stopped: null, repair: null, proposal: null, ...patch });

describe("talkOf", () => {
  it("is null for a room that does not read phrases, and for a spectator", () => {
    expect(talkOf(room({}), 0)).toBeNull();
    expect(talkOf(room({ talk: { reads: [true, true], free: [false, false] } }), null)).toBeNull();
    expect(talkOf(null, 0)).toBeNull();
  });

  it("leaves a private table's field open whatever the switches say", () => {
    expect(talkOf(room({ talk: { reads: [true, true], free: [false, false] } }), 0)).toEqual({ isPublic: false, otherReads: true, mine: false, other: false, field: true });
  });

  it("opens a public table's field when both seats are on, and closes it when either turns off", () => {
    const talk = (free: boolean[]) => talkOf(room({ isPublic: true, talk: { reads: [true, true], free } }), 1);
    expect(talk([false, false])?.field).toBe(false);
    expect(talk([true, false])?.field).toBe(false);
    expect(talk([false, true])).toMatchObject({ mine: true, other: false, field: false });
    expect(talk([true, true])).toMatchObject({ mine: true, other: true, field: true });
  });

  it("counts a seat of an older app as on, since it cannot turn the switch on", () => {
    const view = room({ isPublic: true, talk: { reads: [true, false], free: [true, false] } });
    expect(talkOf(view, 0)).toMatchObject({ otherReads: false, mine: true, other: true, field: true });
    expect(talkOf(room({ isPublic: true, talk: { reads: [true, false], free: [false, false] } }), 0)).toMatchObject({ otherReads: false, field: false });
  });

  it("keeps a public table's field shut while the second seat is empty", () => {
    expect(talkOf(room({ isPublic: true, seats: [seat(0)], talk: { reads: [true], free: [true] } }), 0)?.field).toBe(false);
  });
});

describe("the switch's note", () => {
  it("says where the table stands for each state", () => {
    const base = { isPublic: true, otherReads: true, field: false };
    expect(freeNote({ ...base, mine: false, other: false }, "Gimli")).toBe(wordsNow().onChFreeOff);
    expect(freeNote({ ...base, mine: true, other: false }, "Gimli")).toBe(freeWaiting("Gimli", wordsNow()));
    expect(freeNote({ ...base, mine: false, other: true }, "Gimli")).toBe(freeAsked("Gimli", wordsNow()));
    expect(freeNote({ ...base, mine: true, other: true, field: true }, "Gimli")).toBe(wordsNow().onChFreeOn);
  });
});
