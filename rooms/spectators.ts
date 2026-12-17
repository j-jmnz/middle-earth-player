// A seat removes a spectator (docs/architecture.md, Room server, The pure room; docs/plans/online-multiplayer.md, 13). The spectator's sockets close with `unwatched`, its public id joins the head's list of removed
// spectators, and the room never takes that account as a spectator again. The list is bounded: past `MAX_UNWATCHED` the oldest is forgotten.
import { MAX_UNWATCHED, type ClientMessage } from "../src/campaign/online/protocol/index.ts";
import { dropSocket } from "./join.ts";
import { refuse, result, type Ctx } from "./out.ts";
import type { Effect, Result, RoomState } from "./types.ts";
import { allSockets, liveSockets, roomMessage, send } from "./view.ts";

type RemoveMessage = Extract<ClientMessage, { type: "removeSpectator" }>;

export function onRemoveSpectator({ room, head, socket, conn }: Ctx, message: RemoveMessage): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  const targets = liveSockets(room).filter(([, connection]) => connection.seat === null && connection.publicId === message.publicId);
  if (targets.length === 0) return refuse(room, socket, "no_change");
  let state: RoomState = room;
  const effects: Effect[] = [];
  for (const [other] of targets) {
    const closed = dropSocket(state, other, "unwatched");
    state = closed.room;
    effects.push(...closed.effects);
  }
  const kept = [...(head.unwatched ?? []).filter((id) => id !== message.publicId), message.publicId].slice(-MAX_UNWATCHED);
  const next: RoomState = state.head ? { ...state, head: { ...state.head, unwatched: kept } } : state;
  return result(next, effects, next.head ? send(allSockets(next), roomMessage(next, next.head)) : []);
}
