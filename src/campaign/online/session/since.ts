// What a player missed at an online table (docs/architecture.md, Online session, Since your last move; docs/plans/online-ux.md, 6). Pure: it reads the room's log and says which moves of the other player came after the last
// entry this device showed. The sheet words them (`src/screens/online/since/`); nothing here knows a word. A seat's Undo takes its move back, so a taken move is not listed.
import { parseIntent } from "../../../rules/core/intent-schema.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import type { Entry, Seat } from "../protocol/index.ts";

/** A move of the other player that stands in the log. */
export interface OtherMove {
  n: number;
  intent: PlayerIntent;
}

/** The numbers the other seat took back with an Undo, from `entries`. */
const takenBack = (entries: readonly Entry[], seat: Seat): ReadonlySet<number> => new Set(entries.flatMap((entry) => (entry.kind === "undo" && entry.seat !== seat && entry.void !== true ? [entry.takes] : [])));

/**
 * The moves of the other player after log number `shown`, oldest first. Nothing is missed (an empty list) when `shown` is null (a copy from before the number was kept, or a game never opened on this device: the first
 * open of a deal), for a spectator (`seat` null: a spectator keeps no copy and sees the table live), and when the log ends at `shown`. A void entry, an Undo's taken move and an intent the schema does not read are left out.
 */
export function missedMoves(shown: number | null, entries: readonly Entry[], seat: Seat | null): OtherMove[] {
  if (shown === null || seat === null) return [];
  const taken = takenBack(entries, seat);
  const moves: OtherMove[] = [];
  for (const entry of entries) {
    if (entry.n <= shown || entry.kind !== "intent" || entry.seat === seat || entry.void === true || taken.has(entry.n)) continue;
    const read = parseIntent(entry.intent);
    if (read.ok) moves.push({ n: entry.n, intent: read.intent });
  }
  return moves;
}

/** The other player's last standing move in the log, or null: the recap of the Online tables list (`src/screens/online/recap.ts`). It reads from the end and parses one intent. */
export function lastOtherMove(entries: readonly Entry[], seat: Seat | null): OtherMove | null {
  if (seat === null) return null;
  const taken = takenBack(entries, seat);
  for (let at = entries.length - 1; at >= 0; at -= 1) {
    const entry = entries[at];
    if (!entry || entry.kind !== "intent" || entry.seat === seat || entry.void === true || taken.has(entry.n)) continue;
    const read = parseIntent(entry.intent);
    return read.ok ? { n: entry.n, intent: read.intent } : null;
  }
  return null;
}
