// Play again (docs/architecture.md, Room server, The pure room): a seat of a dealt table names the waiting room it opened for the same two players. The room keeps the first code (and the seat's pick of scenario, difficulty and decks, when it sent one) and tells both seats, so the
// other player can join it from the result screen. The room never opens a table itself.
import type { ClientMessage } from "../src/campaign/online/protocol/index.ts";
import { refuse, result, type Ctx } from "./out.ts";
import type { Result } from "./types.ts";
import { allSockets, roomMessage, send, withHead } from "./view.ts";

export function onAgain({ room, head, socket, conn }: Ctx, message: Extract<ClientMessage, { type: "again" }>): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.phase !== "playing" && head.phase !== "over") return refuse(room, socket, "not_started");
  if (head.next !== undefined) return refuse(room, socket, "no_change");
  const next = withHead(room, { next: message.code, ...(message.pick ? { pick: message.pick } : {}) });
  return result(next, send(allSockets(next), roomMessage(next, next.head ?? head)));
}
