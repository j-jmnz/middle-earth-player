// Who may read what of the room's picture (docs/architecture.md, Room server, The pure room): the list of spectators by name goes to the seats only. A handler builds the whole picture; `forAudience` splits each
// `room` and `joined` message by the role of its sockets, so no handler has to remember it.
import type { RoomView, ServerMessage } from "../src/campaign/online/protocol/index.ts";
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

// A client built before the fixed phrases does not know `talk` either.
const withoutTalk = (view: RoomView): RoomView => {
  const { talk: _talk, ...rest } = view;
  return rest;
};

const viewOf = (message: ServerMessage, seated: boolean, counts: boolean, phrases: boolean): ServerMessage => {
  if (message.type !== "room" && message.type !== "joined") return message;
  const named = seated ? message.room : withoutNames(message.room);
  const counted = counts ? named : withoutCount(named);
  return { ...message, room: phrases ? counted : withoutTalk(counted) };
};

/** The effects with every picture of the room split: the seats get the list of spectators, everyone else gets the picture without it, a client that did not ask for the count gets the picture without `dealAt`, and one that did not ask for the phrases gets it without `talk`. */
export function forAudience(effects: Effect[], room: RoomState): Effect[] {
  return effects.flatMap((effect): Effect[] => {
    if (effect.type !== "send" || (effect.message.type !== "room" && effect.message.type !== "joined")) return [effect];
    const groups = new Map<string, string[]>();
    for (const socket of effect.to) {
      const connection = room.connections[socket];
      const live = connection?.stage === "live" ? connection : null;
      const key = `${live !== null && live.seat !== null ? "s" : "o"}${live?.counts === true ? "c" : "n"}${live?.phrases === true ? "p" : "n"}`;
      groups.set(key, [...(groups.get(key) ?? []), socket]);
    }
    return [...groups].map(([key, to]) => ({ ...effect, to, message: viewOf(effect.message, key[0] === "s", key[1] === "c", key[2] === "p") }));
  });
}
