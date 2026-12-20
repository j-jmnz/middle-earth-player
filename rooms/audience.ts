// Who may read what of the room's picture (docs/architecture.md, Room server, The pure room): the list of spectators by name goes to the seats only. A handler builds the whole picture; `forAudience` splits each
// `room` and `joined` message by the role of its sockets, so no handler has to remember it.
import type { RoomView, Seat, ServerMessage } from "../src/campaign/online/protocol/index.ts";
import type { Effect, RoomState } from "./types.ts";

const withoutNames = (view: RoomView): RoomView => {
  const { watchers: _names, ...rest } = view;
  return rest;
};
// A client built before the count does not know `dealAt`, and its strict schema would refuse the picture: it gets none.
const withoutCount = (view: RoomView): RoomView => {
  const { dealAt: _at, ...rest } = view;
  return rest;
};

// What a seat reads of the thanks (rooms/thanks.ts): its own, and the other seat's unless it hides that seat. A spectator reads none, and nobody is told that a thanks was cut.
const thanksFor = (view: RoomView, seat: Seat | null, hides: boolean): RoomView => {
  if (view.after === undefined) return view;
  const mine = seat === null ? [null, null] : view.after.thanks.map((thanks, at) => (at === seat || !hides ? thanks : null));
  return { ...view, after: { ...view.after, thanks: mine } };
};

// A client built before the fixed phrases does not know `talk` or `after` either (the word `phrases=1` is also the word of the after-game shapes).
const withoutTalk = (view: RoomView): RoomView => {
  const { talk: _talk, after: _after, ...rest } = view;
  return rest;
};

// A client built before the results does not know `results`: it gets none, and so sends no `result` (rooms/ends.ts).
const withoutResults = (view: RoomView): RoomView => {
  const { results: _results, ...rest } = view;
  return rest;
};

// A client built before Master Burglar's deck field does not know `burglar` either.
const withoutBurglar = (view: RoomView): RoomView => {
  const { burglar: _burglar, ...rest } = view;
  return rest;
};

const viewOf = (message: ServerMessage, seat: Seat | null, hides: boolean, counts: boolean, phrases: boolean, results: boolean, burglar: boolean): ServerMessage => {
  if (message.type !== "room" && message.type !== "joined") return message;
  const named = seat !== null ? message.room : withoutNames(message.room);
  const counted = counts ? named : withoutCount(named);
  const resulted = results ? counted : withoutResults(counted);
  const told = burglar ? resulted : withoutBurglar(resulted);
  return { ...message, room: phrases ? thanksFor(told, seat, hides) : withoutTalk(told) };
};

/** The effects with every picture of the room split: the seats get the list of spectators, everyone else gets the picture without it, a client that did not ask for the count gets the picture without `dealAt`, one that did not ask for the phrases gets it without `talk` and `after`, one that did not ask for the results gets it without `results`, one that did not ask for `burglar=1` gets it without `burglar`, and each audience reads the thanks it may. */
export function forAudience(effects: Effect[], room: RoomState): Effect[] {
  return effects.flatMap((effect): Effect[] => {
    if (effect.type !== "send" || (effect.message.type !== "room" && effect.message.type !== "joined")) return [effect];
    const groups = new Map<string, { to: string[]; seat: Seat | null; hides: boolean }>();
    for (const socket of effect.to) {
      const connection = room.connections[socket];
      const live = connection?.stage === "live" ? connection : null;
      const seat = live?.seat ?? null;
      const hides = seat !== null && room.head?.seats[seat]?.chat?.hides === true;
      const key = `${seat ?? "o"}${hides ? "h" : "v"}${live?.counts === true ? "c" : "n"}${live?.phrases === true ? "p" : "n"}${live?.results === true ? "r" : "n"}${live?.burglar === true ? "b" : "n"}`;
      const held = groups.get(key);
      groups.set(key, { to: [...(held?.to ?? []), socket], seat, hides });
    }
    return [...groups].map(([key, group]) => ({ ...effect, to: group.to, message: viewOf(effect.message, group.seat, group.hides, key[2] === "c", key[3] === "p", key[4] === "r", key[5] === "b") }));
  });
}
