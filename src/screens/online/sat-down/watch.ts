// The watcher of the sat-down notice (docs/architecture.md, Online session, The sat-down notice): while the switch is on, the player is signed in and a table of the device waits for a second player, it asks the account server for
// the player's tables (the one read the Online tables list makes; `GET /rooms`) every `SAT_POLL_MS` and once when the app comes to the front, and raises the notice for each table whose free seat now holds a player. It keeps
// no socket: the room's socket belongs to the waiting room's screen, and a screen that is left closes its store. Nothing is asked while no table waits, the app is behind or the player looks at the only waiting room.
import type { TableRow } from "../../account/answers";
import { seatsTaken, shouldWatch } from "./decide";

/** How often the tables are asked for. About 120 asks an hour, inside the account server's 300 an hour for the list (accounts/limits.ts, `rooms`). */
export const SAT_POLL_MS = 30_000;

/** What the watcher needs of its surroundings; each is a seam for the tests. */
export interface SatWatchDeps {
  /** The codes of the player's own tables on this device that wait for a second player. */
  waiting(): string[];
  /** The player's tables as the account server lists them, or null when the ask failed. */
  list(): Promise<TableRow[] | null>;
  /** The code of the waiting room the player is looking at, or null (also while the app is behind). */
  looking(): string | null;
  /** Tells the player. */
  raise(sat: { code: string; scenarioId: string; name: string | null }): void;
  /** Calls `listener` when the app comes to the front. Returns the way to stop. */
  onForeground(listener: () => void): () => void;
  /** A timer: calls `run` after `ms`, returns the way to cancel. */
  later(run: () => void, ms: number): () => void;
}

/** Starts the watch and returns its stop. It cancels its timer and its listener and ignores an answer that comes after. */
export function startSatWatch(deps: SatWatchDeps): () => void {
  let free: ReadonlySet<string> = new Set();
  let stopped = false;
  let cancel: (() => void) | null = null;
  let asking = false;

  const schedule = (): void => {
    cancel?.();
    cancel = stopped ? null : deps.later(() => void tick(), SAT_POLL_MS);
  };
  async function tick(): Promise<void> {
    if (stopped || asking) return;
    schedule();
    const looking = deps.looking();
    if (!shouldWatch({ on: true, signedIn: true, waiting: deps.waiting(), looking })) return;
    asking = true;
    const rooms = await deps.list();
    asking = false;
    if (stopped || rooms === null) return;
    // Read again after the answer: the player may have opened the waiting room while the ask was on its way.
    const look = seatsTaken(free, rooms, deps.looking());
    free = look.free;
    for (const sat of look.sat) deps.raise(sat);
  }

  const off = deps.onForeground(() => void tick());
  void tick();
  return () => {
    stopped = true;
    cancel?.();
    off();
  };
}
