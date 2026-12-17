// A thanks after the game (docs/architecture.md, Room server, After the game; docs/online-chat-duties.md, Thanks after a game): a seat of a dealt table gives the other seat one of three fixed thanks, once a game. The room keeps the id in the
// head, so the other seat can read it on its result or on its next connection, and deletes it with the room. Nothing is counted and no bad mark exists. `rooms/audience.ts` decides who reads it: the other seat, unless it hides the giver.
import type { ClientMessage } from "../src/campaign/online/protocol/index.ts";
import { refuse, result, type Ctx } from "./out.ts";
import type { Result } from "./types.ts";
import { allSockets, roomMessage, send, withHead } from "./view.ts";

export function onThank({ room, head, socket, conn }: Ctx, message: Extract<ClientMessage, { type: "thank" }>): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.phase !== "playing" && head.phase !== "over") return refuse(room, socket, "not_started");
  // A seat that blocked the other player gives no thanks.
  if (head.seats[conn.seat]?.chat?.hides === true) return refuse(room, socket, "not_allowed");
  if (head.thanks?.[conn.seat] != null) return refuse(room, socket, "no_change");
  const thanks: [typeof message.say | null, typeof message.say | null] = [head.thanks?.[0] ?? null, head.thanks?.[1] ?? null];
  thanks[conn.seat] = message.say;
  const next = withHead(room, { thanks });
  return result(next, send(allSockets(next), roomMessage(next, next.head ?? head)));
}
