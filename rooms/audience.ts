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

const viewOf = (message: ServerMessage, seated: boolean, counts: boolean): ServerMessage => {
  if (message.type !== "room" && message.type !== "joined") return message;
  const room = counts ? (seated ? message.room : withoutNames(message.room)) : withoutCount(seated ? message.room : withoutNames(message.room));
  return { ...message, room };
};

/** The effects with every picture of the room split: the seats get the list of spectators, everyone else gets the picture without it, and a client that did not ask for the count gets the picture without `dealAt`. */
export function forAudience(effects: Effect[], room: RoomState): Effect[] {
  return effects.flatMap((effect): Effect[] => {
    if (effect.type !== "send" || (effect.message.type !== "room" && effect.message.type !== "joined")) return [effect];
    const groups = new Map<string, string[]>();
    for (const socket of effect.to) {
      const connection = room.connections[socket];
      const live = connection?.stage === "live" ? connection : null;
      const key = `${live !== null && live.seat !== null ? "s" : "o"}${live?.counts === true ? "c" : "n"}`;
      groups.set(key, [...(groups.get(key) ?? []), socket]);
    }
    return [...groups].map(([key, to]) => ({ ...effect, to, message: viewOf(effect.message, key[0] === "s", key[1] === "c") }));
  });
}
