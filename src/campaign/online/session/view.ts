// What the table and the dock read of an online session (docs/architecture.md, Online session). Pure.
import { isWindowOf } from "../../../rules/engine/sender.ts";
import { PROTOCOL_VERSION, type Seat, type StopReason } from "../protocol/index.ts";
import { isContinued } from "../../replay.ts";

import { whyNot } from "./moves.ts";
import { caughtUp } from "./table.ts";
import type { EndReason, LogRounds, Session } from "./types.ts";

/** What the dock says about the session. `waiting` is a newer build that replayed the log and waits for the other player to update (the dock names the player: `waitingFor`). */
export type Status =
  | { kind: "ended"; reason: EndReason }
  | { kind: "connecting" }
  | { kind: "disconnected" }
  | { kind: "lobby" }
  | { kind: "syncing" }
  | { kind: "live" }
  | { kind: "repairing" }
  | { kind: "waiting"; waitingFor: string | null }
  | { kind: "update"; needs: UpdateNeeds | null }
  | { kind: "mismatch" }
  | { kind: "stopped"; reason: StopReason }
  | { kind: "given"; by: string | null }
  | { kind: "over" };

/**
 * What a table that this build is too old for needs: the engine of the room's stamp, or one protocol above this build's (the room refused the hello and said the app must update).
 * Null when the room is the one that is behind (`mustUpdate` "room"): updating this app does not help, so the app draws no update.
 */
export type UpdateNeeds = { engine?: number; protocol?: number };

function updateNeeds(s: Session): UpdateNeeds | null {
  if (s.mustUpdate === "app") return { protocol: PROTOCOL_VERSION + 1 };
  if (s.mustUpdate === "room") return null;
  return s.room ? { engine: s.room.stamp.engine } : null;
}

export function statusOf(s: Session): Status {
  if (s.ended !== null) return { kind: "ended", reason: s.ended };
  if (s.stop !== null) return { kind: "stopped", reason: s.stop };
  if (s.stamp === "older" || s.mustUpdate !== null) return { kind: "update", needs: updateNeeds(s) };
  if (!s.up || !s.joined) return { kind: s.everJoined ? "disconnected" : "connecting" };
  if (s.deal === null) return { kind: "lobby" };
  if (s.room?.phase === "over") return { kind: "over" };
  // The other player gave the seat up: the table waits for this player's answer, whatever the connection is doing.
  if (s.room?.given !== undefined && s.seat !== null && s.room.given !== s.seat) return { kind: "given", by: s.room.seats.find((seat) => seat.seat === s.room?.given)?.displayName ?? null };
  if (s.stamp === "newer" && s.replay === "mismatch" && !s.reported) return { kind: "mismatch" };
  if (s.stamp === "newer" && s.replay !== null) {
    const other = s.seat === null ? null : (s.room?.seats.find((seat) => seat.seat !== s.seat)?.displayName ?? null);
    return { kind: "waiting", waitingFor: other };
  }
  if (s.repair !== null) return { kind: "repairing" };
  return caughtUp(s) ? { kind: "live" } : { kind: "syncing" };
}

/** The seat of this client, or null for a spectator. */
export const seatOf = (s: Session): Seat | null => s.seat;

/** The table offers intents only in this seat's windows, and only when a move can go now. */
export function canAct(s: Session): boolean {
  return s.shown !== null && s.seat !== null && whyNot(s) === null && s.confirmed !== null && isWindowOf(s.confirmed, s.seat);
}

/** Whose decision the table waits for: the player's own (`mine`), the other's (`theirs`), or null before a deal and for a spectator. The Scenarios tab says it as Your turn or Waiting for the other player. */
export function turnOf(s: Session): "mine" | "theirs" | null {
  if (s.confirmed === null || s.seat === null) return null;
  return isWindowOf(s.confirmed, s.seat) ? "mine" : "theirs";
}

/** Whether the confirmed game has ended, won or lost. The room's phase stays playing until a resign is agreed, so a list of tables reads the end from the game. */
export const gameOver = (s: Session): boolean => s.confirmed !== null && (s.confirmed.lost || s.confirmed.stageCleared);

/** Whether the game was repaired or continued across an update, so its run is marked as a continued game's is. */
export const continued = (s: Session): boolean => s.active !== null && isContinued(s.active);

/** The device whose state a repair took as the game's start: the host's, shown as "set from the host's device". Null for a game never repaired. */
export const setFrom = (s: Session): Seat | null => s.setFrom;

/** Whether the last move can be taken back now, as the table's Undo shows it. */
export const canUndo = (s: Session): boolean => whyNot(s) === null && s.stack.at(-1)?.seat === s.seat && s.stack.at(-1)?.hidden === false;

/** The rounds of the table shown, or null when the session folds none (the table then folds each move itself): the confirmed table's, with the player's moves the room has not answered while the table shows them, or without the move an Undo takes back. */
export function roundsShown(s: Session): LogRounds | null {
  const pending = s.pending;
  const fold = s.config.foldRounds;
  if (!fold) return null;
  if (!pending || pending.dropped || pending.after === null) return s.rounds;
  if (pending.kind === "undo") return s.stack.at(-1)?.rounds ?? s.rounds;
  return pending.tried.reduce((rounds, one) => fold(rounds, one.before, one.state, one.steps, s.config.ctx, one.intent), s.rounds);
}
