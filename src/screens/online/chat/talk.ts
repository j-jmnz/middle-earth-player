// What the table says without typing, as the screen reads it from the room's picture (docs/architecture.md, Room server, Phrases; docs/online-chat-duties.md, Fixed phrases). Pure.
import type { RoomView } from "../../../campaign/online/protocol";
import { freeAsked, freeWaiting } from "./words";
import { wordsNow } from "../../../ui/words";

export type Talk = {
  isPublic: boolean;
  /** The other player's app reads phrases. A phrase said to an older app shows nowhere, so the row is off and says why. */
  otherReads: boolean;
  /** This player turned Free text on, and the other player did (an older app counts as on: the room's rule, `rooms/chat.ts`, `freeAllowed`). */
  mine: boolean;
  other: boolean;
  /** The free-text field is open: always at a private table, and at a public one when both players are on. */
  field: boolean;
};

/**
 * The reading of `talk` in the room's picture for the seat `seat`, or null when the room does not read phrases (a room built before them: no `talk`, so no phrase row, no switch and the field as it always was) and for a spectator.
 */
export function talkOf(room: RoomView | null, seat: number | null): Talk | null {
  if (room === null || seat === null || room.talk === undefined) return null;
  const other = seat === 0 ? 1 : 0;
  const otherReads = room.talk.reads[other] === true;
  const mine = room.talk.free[seat] === true;
  const theirs = room.seats.length === 2 && (!otherReads || room.talk.free[other] === true);
  return { isPublic: room.isPublic, otherReads, mine, other: theirs, field: !room.isPublic || (mine && theirs) };
}

/** What the switch's note says at a public table: off, waiting for the other player, asked by the other player, or on. */
export const freeNote = (talk: Talk, name: string): string => (talk.mine && talk.other ? wordsNow().onChFreeOn : talk.mine ? freeWaiting(name, wordsNow()) : talk.other ? freeAsked(name, wordsNow()) : wordsNow().onChFreeOff);
