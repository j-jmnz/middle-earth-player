// The small parts every handler of the room uses: the context of a message from a live socket, a result with no effects, a refusal, and the time of the last move (docs/architecture.md, Room server, The pure room).
import { TOUCH_GRANULARITY_MS, type Refusal } from "../src/campaign/online/protocol/index.ts";
import type { Effect, Head, LiveConnection, Result, RoomState } from "./types.ts";
import { sendTo } from "./view.ts";

/** A message from a live socket of a room that exists. */
export interface Ctx {
  room: RoomState;
  head: Head;
  socket: string;
  conn: LiveConnection;
  now: number;
}

export const unchanged = (room: RoomState): Result => ({ room, effects: [] });
export const result = (room: RoomState, ...effects: Effect[][]): Result => ({ room, effects: effects.flat() });

/** Refuses a message and drops it. `counted` adds it to the refused-intents count. */
export function refuse(room: RoomState, socket: string, reason: Refusal, options: { id?: string; counted?: boolean } = {}): Result {
  const message = options.id === undefined ? { type: "refused" as const, reason } : { type: "refused" as const, reason, id: options.id };
  return result(room, sendTo(socket, message), options.counted ? [{ type: "count", metric: "refused" }] : []);
}

/** A head whose last move is now, unless it was written within the hour. */
export const touched = (head: Head, now: number): Head => (now - head.lastMove >= TOUCH_GRANULARITY_MS ? { ...head, lastMove: now } : head);
