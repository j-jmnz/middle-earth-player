// The online session: one game played against a room (docs/architecture.md, Online session). The pure core is `onlineStep`; the link is its socket; `view.ts` is what the table and the dock read.
export { onlineStep, openSession } from "./step.ts";
export { createLink, reconnectDelay, RECONNECT_LATER_MS, TICK_MS, NO_ANSWER, NO_SOCKET, NoTicket, type FailedTries, type Link, type LinkDeps, type LinkSocket, type OpenSocket } from "./link.ts";
export { canAct, canUndo, continued, gameOver, roundsShown, seatOf, setFrom, statusOf, turnOf, type Status, type UpdateNeeds } from "./view.ts";
export { decisionCue, type DecisionCue } from "./cue.ts";
export { lastOtherMove, missedMoves, type OtherMove } from "./since.ts";
export { whyNot } from "./moves.ts";
export { canCloseDealt, closedUnplayed } from "./lobby.ts";
export { canHandOver, canSendSeat, seatOffer, type SeatOffer } from "./seats.ts";
export { faultReport, reportTooLarge, type FaultReport } from "./report.ts";
export { copyOf, type StoredCopy } from "./copy.ts";
export { STALL_MS, type Effect, type EndReason, type Fault, type Input, type Move, type Result, type Session, type SessionConfig } from "./types.ts";
