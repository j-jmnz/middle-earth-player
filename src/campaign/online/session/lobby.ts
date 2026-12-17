// What the session sends from the waiting room (docs/architecture.md, Online session; the room's half is `rooms/lobby.ts`): a seat's deck with its face, its Ready mark, the host's deal (sent only to a room that sends no count) and the seats' ways out. Each goes only
// while the socket is joined to a room that has not dealt; the room checks who may send it and answers a refusal. Pure.
import type { ClientMessage, NextPick } from "../protocol/index.ts";

import type { Draft, Input, Session } from "./types.ts";

type LobbyInput = Extract<Input, { type: "deck" | "ready" | "deal" | "leave" | "remove" | "closeTable" }>;

const messageOf = (input: LobbyInput): ClientMessage => {
  switch (input.type) {
    case "deck":
      return { type: "deck", deck: input.deck, face: input.face };
    case "ready":
      return { type: "ready", ready: input.ready };
    case "deal":
      return { type: "deal" };
    case "leave":
      return { type: "leave" };
    case "remove":
      return { type: "remove" };
    case "closeTable":
      return { type: "closeTable" };
  }
};

export function onLobby(s: Session, input: LobbyInput): Draft {
  if (!s.up || !s.joined || s.seat === null || s.deal !== null || s.ended !== null) return { session: s, effects: [], moves: [] };
  return { session: s, effects: [{ type: "send", message: messageOf(input) }], moves: [] };
}

/** Play again: the new waiting room's code goes to the room, which tells the other seat. Sent only on a dealt table. The pick (scenario, difficulty, decks) goes only to a room that sent `RoomView.after`: an older room's strict schema refuses it. */
export function onAgain(s: Session, code: string, pick?: NextPick): Draft {
  if (!s.up || !s.joined || s.seat === null || s.deal === null || s.ended !== null) return { session: s, effects: [], moves: [] };
  const message: ClientMessage = pick !== undefined && s.room?.after !== undefined ? { type: "again", code, pick } : { type: "again", code };
  return { session: s, effects: [{ type: "send", message }], moves: [] };
}
