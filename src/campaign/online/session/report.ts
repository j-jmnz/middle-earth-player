// The fault report of a difference, a void number or a stopped table (docs/architecture.md, Online session, Fault report): the scenario, both decks, the seed, the log, this client's digests and the stamps,
// and no name, no account and no chat. The room has no message to send it yet; this is the payload. The room's code is left out as well: it opens the table. Pure.
import { MAX_REPORT_BYTES, type ClientMessage, type Deal, type DigestItem, type Entry, type Stamp } from "../protocol/index.ts";

import { stampOf } from "./table.ts";
import type { Fault, Session } from "./types.ts";

export interface FaultReport {
  version: 1;
  scenarioId: string | null;
  difficulty: string | null;
  /** The resources each hero started with, for a house rule table only. */
  startingResources?: number;
  seed: number;
  decks: Deal["decks"];
  /** The log after the game's start, with the room's checks and void marks, and the number the start is after (0 for the deal). */
  startN: number;
  entries: readonly Entry[];
  /** This client's digests of the numbers the room has not settled, the number in dispute among them. The other seat's are the room's. */
  digests: readonly DigestItem[];
  faults: readonly Fault[];
  /** What this build replays on, and what the room replays on. */
  stamp: Stamp;
  roomStamp: Stamp | null;
}

/** The report of the session's faults, or null when it has none to report or no game dealt. */
export function faultReport(s: Session): FaultReport | null {
  if (s.faults.length === 0 || !s.deal) return null;
  const digests = Object.values(s.tail).map((entry) => entry.item);
  return {
    version: 1,
    scenarioId: s.room?.scenarioId ?? null,
    difficulty: s.room?.difficulty ?? null,
    ...(s.room?.startingResources !== undefined ? { startingResources: s.room.startingResources } : {}),
    seed: s.deal.seed,
    decks: s.deal.decks,
    startN: s.startN,
    entries: s.entries,
    digests,
    faults: s.faults,
    stamp: stampOf(s.config),
    roomStamp: s.room?.stamp ?? null,
  };
}

/** The `report` message of the session's faults, or null when there is none. */
export function reportMessage(s: Session): Extract<ClientMessage, { type: "report" }> | null {
  const report = faultReport(s);
  return report ? { type: "report", report: { ...report, entries: [...report.entries], digests: [...report.digests], faults: [...report.faults] } } : null;
}

/** Whether the report is over the room's limit (`MAX_REPORT_BYTES`): it is then never sent, and the screen says so. */
export function reportTooLarge(s: Session): boolean {
  const message = reportMessage(s);
  return message !== null && JSON.stringify(message).length > MAX_REPORT_BYTES;
}
