// The waiting room's picture, from the room's view (docs/architecture.md, Online session; docs/brief.md, Screens). Who sits where, what each seat shows, whether this player may mark Ready, and when the room deals, with the
// one sentence that says why not. Pure: the screen draws what this returns and sends the moves the room allows.
import type { Face, RoomView, Seat } from "./protocol/index.ts";

import { crossProblem } from "./deck.ts";

export type SeatLine = {
  seat: Seat;
  publicId: string;
  name: string;
  /** This player's own seat. */
  you: boolean;
  ready: boolean;
  hasDeck: boolean;
  face: Face | null;
  connected: boolean;
};

export type Lobby = {
  /** The two places, in seat order: a seat nobody holds is null. */
  seats: readonly [SeatLine | null, SeatLine | null];
  /** The seat of this player, or null for a spectator. */
  mine: Seat | null;
  /** The two decks cannot be dealt together: the sentence that names the card. */
  problem: string | null;
  /** This player may mark Ready (a deck is chosen and the two decks fit together). */
  canReady: boolean;
  /** The room's deal time while it counts (both seats are Ready), or null. The screen shows the seconds left (`screens/online/waiting/count.ts`). */
  dealAt: number | null;
  /** This player is the host and the room counts nothing although both seats are Ready: a room built before the count, which waits for the host's deal. The host's client then sends it. */
  hostDeals: boolean;
  /** Why the room does not count: no second player, a seat without a deck, two decks that cannot be played together (`problem` names the card), or a seat not Ready; null while it counts. The screen words it. */
  wait: "seat" | "decks" | "cards" | "ready" | null;
};

const lineOf = (room: RoomView, seat: Seat, mine: Seat | null): SeatLine | null => {
  const view = room.seats.find((item) => item.seat === seat);
  return view ? { seat, publicId: view.publicId, name: view.displayName, you: seat === mine, ready: view.ready, hasDeck: view.hasDeck, face: view.face, connected: view.connected } : null;
};

/** The waiting room for a player at `seat` (null: a spectator). `nameOf` gives a card's name for the sentence about a card. */
export function lobbyOf(room: RoomView, seat: Seat | null, nameOf: (code: string) => string): Lobby {
  const first = lineOf(room, 0, seat);
  const second = lineOf(room, 1, seat);
  const problem = first?.face && second?.face ? crossProblem(first.face, second.face, nameOf) : null;
  const own = seat === 0 ? first : seat === 1 ? second : null;
  const canReady = own !== null && own.hasDeck && problem === null;
  const bothReady = first?.ready === true && second?.ready === true;
  const wait = second === null ? "seat" : !first?.hasDeck || !second.hasDeck ? "decks" : problem !== null ? "cards" : bothReady ? null : "ready";
  return { seats: [first, second], mine: seat, problem, canReady, dealAt: wait === null ? (room.dealAt ?? null) : null, hostDeals: seat === 0 && wait === null && room.dealAt === undefined, wait };
}
