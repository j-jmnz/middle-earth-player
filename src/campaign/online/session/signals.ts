// The session's half of the live signals (docs/architecture.md, Online session, Signals): what a seat shows goes out as one `signal` message made on the log number the session has applied, and only while a signal can mean
// something to the room: a seat (never a spectator) of a game in play, joined and resumed, on a table that is not stopped, in repair or being replayed. The session keeps no signal and no signal changes it: the room
// does not store one, a lost one is harmless, and the marks of the other seat are the store's (`store/signals.ts`).
import type { SignalData } from "../protocol/index.ts";

import { draft } from "./draft.ts";
import type { Draft, Session } from "./types.ts";

/** Whether this client may send a signal now. */
export function canSignal(s: Session): boolean {
  return s.up && s.joined && s.resumed && s.seat !== null && s.deal !== null && s.room?.phase === "playing" && s.stop === null && s.repair === null && !s.rebuilding && s.room.given === undefined && s.ended === null;
}

export function onSignal(s: Session, data: SignalData): Draft {
  return canSignal(s) ? draft(s, { type: "send", message: { type: "signal", n: s.applied, data } }) : draft(s);
}
