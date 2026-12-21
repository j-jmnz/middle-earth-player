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

// A client built before the house rule number does not know `startingResources`. The room refuses such a client at a table that deals one (rooms/join.ts), so only a table as printed reaches it, and the field is absent there.
const withoutResources = (view: RoomView): RoomView => {
  const { startingResources: _resources, ...rest } = view;
  return rest;
};

// A client built before the Mirror log's deck field does not know `mirror` either.
const withoutMirror = (view: RoomView): RoomView => {
  const { mirror: _mirror, ...rest } = view;
  return rest;
};

const viewOf = (message: ServerMessage, seat: Seat | null, hides: boolean, counts: boolean, phrases: boolean, results: boolean, burglar: boolean, mirror: boolean, resources: boolean): ServerMessage => {
  if (message.type !== "room" && message.type !== "joined") return message;
  const named = seat !== null ? message.room : withoutNames(message.room);
  const counted = counts ? named : withoutCount(named);
  const resulted = results ? counted : withoutResults(counted);
  const burgled = burglar ? resulted : withoutBurglar(resulted);
  const told = mirror ? burgled : withoutMirror(burgled);
  const priced = resources ? told : withoutResources(told);
  return { ...message, room: phrases ? thanksFor(priced, seat, hides) : withoutTalk(priced) };
};

// A deck that holds `masterBurglar` cannot be read by an older app (its strict deck schema throws): the room never strips the field (the client would deal another game) and never reads a deck otherwise.
const holdsKey = (key: string) => (deck: unknown): boolean => typeof deck === "object" && deck !== null && !Array.isArray(deck) && key in deck;
const holdsBurglar = holdsKey("masterBurglar");
const holdsMirror = holdsKey("mirrorLog");
const dealOf = (message: ServerMessage): Extract<ServerMessage, { type: "dealt" }>["deal"] | null => (message.type === "dealt" ? message.deal : message.type === "joined" ? message.deal : null);

/** A deal that holds `masterBurglar` goes to the sockets that asked with `burglar=1`, one that holds `mirrorLog` to those that asked with `mirror=1`; every other socket is sent the update-needed refusal and closed (docs/architecture.md, Protocol), and gets no `dealt` or `joined`. */
function guardDeal(effects: Effect[], room: RoomState): Effect[] {
  return effects.flatMap((effect): Effect[] => {
    if (effect.type !== "send") return [effect];
    const deal = dealOf(effect.message);
    if (!deal || !deal.decks.some((deck) => holdsBurglar(deck) || holdsMirror(deck))) return [effect];
    const needsBurglar = deal.decks.some(holdsBurglar);
    const needsMirror = deal.decks.some(holdsMirror);
    const reads = (socket: string): boolean => {
      const connection = room.connections[socket];
      return connection?.stage === "live" && (!needsBurglar || connection.burglar === true) && (!needsMirror || connection.mirror === true);
    };
    const kept = effect.to.filter(reads);
    const dropped = effect.to.filter((socket) => !reads(socket));
    return [
      ...(kept.length > 0 ? [{ ...effect, to: kept }] : []),
      ...dropped.flatMap((socket): Effect[] => [{ type: "send", to: [socket], message: { type: "refused", reason: "protocol", update: "app" } }, { type: "close", socket, reason: "protocol" }]),
    ];
  });
}

/** The effects with every picture of the room split: the seats get the list of spectators, everyone else gets the picture without it, a client that did not ask for the count gets the picture without `dealAt`, one that did not ask for the phrases gets it without `talk` and `after`, one that did not ask for the results gets it without `results`, one that did not ask for `burglar=1` gets it without `burglar`, one that did not ask for `resources=1` gets it without `startingResources`, and each audience reads the thanks it may. */
export function forAudience(all: Effect[], room: RoomState): Effect[] {
  return guardDeal(all, room).flatMap((effect): Effect[] => {
    if (effect.type !== "send" || (effect.message.type !== "room" && effect.message.type !== "joined")) return [effect];
    const groups = new Map<string, { to: string[]; seat: Seat | null; hides: boolean }>();
    for (const socket of effect.to) {
      const connection = room.connections[socket];
      const live = connection?.stage === "live" ? connection : null;
      const seat = live?.seat ?? null;
      const hides = seat !== null && room.head?.seats[seat]?.chat?.hides === true;
      const key = `${seat ?? "o"}${hides ? "h" : "v"}${live?.counts === true ? "c" : "n"}${live?.phrases === true ? "p" : "n"}${live?.results === true ? "r" : "n"}${live?.burglar === true ? "b" : "n"}${live?.mirror === true ? "m" : "n"}${live?.resources === true ? "s" : "n"}`;
      const held = groups.get(key);
      groups.set(key, { to: [...(held?.to ?? []), socket], seat, hides });
    }
    return [...groups].map(([key, group]) => ({ ...effect, to: group.to, message: viewOf(effect.message, group.seat, group.hides, key[2] === "c", key[3] === "p", key[4] === "r", key[5] === "b", key[6] === "m", key[7] === "s") }));
  });
}
