// The watcher of the sat-down notice (docs/architecture.md, Online session, The sat-down notice): while the notice is on (`satNoticeOn`), the player is signed in and a table of the device waits for a second player, it asks the account server for
// the player's tables (the one read the Online tables list makes; `GET /rooms`) every `SAT_POLL_MS` and once when the app comes to the front, and raises the notice for each table whose free seat now holds a player. It keeps
// no socket: the room's socket belongs to the waiting room's screen, and a screen that is left closes its store. Nothing is asked while no table waits, the app or the tab is not active (the timer stops and the next look
// is the one when the app comes back) or the player looks at the only waiting room.
import type { TableRow } from "../../account/answers";
import { satNoticeOn, seatsTaken, shouldWatch } from "./decide";

/** How often the tables are asked for. About 120 asks an hour, inside the account server's 300 an hour for the list (accounts/limits.ts, `rooms`). */
export const SAT_POLL_MS = 30_000;

/** What the watcher needs of its surroundings; each is a seam for the tests. */
export interface SatWatchDeps {
  /** The codes of the player's own tables on this device that wait for a second player. */
  waiting(): string[];
  /** The player's tables as the account server lists them, or null when the ask failed. */
  list(): Promise<TableRow[] | null>;
  /** Whether the app (or the browser tab) is in front. While it is not, the timer stops and nothing is asked. */
  active(): boolean;
  /** The code of the waiting room the player is looking at, or null (also while the app is behind). */
  looking(): string | null;
  /** The player's stored choice of the notice (null until they chose): a table's default is on when it is public. */
  choice(): boolean | null;
  /** Tells the player. */
  raise(sat: { code: string; scenarioId: string; name: string | null }): void;
  /** Calls `listener` when the app comes to the front. Returns the way to stop. */
  onForeground(listener: () => void): () => void;
  /** Calls `listener` when the waiting room on screen changes. Returns the way to stop. */
  onLooking(listener: () => void): () => void;
  /** A timer: calls `run` after `ms`, returns the way to cancel. */
  later(run: () => void, ms: number): () => void;
}

/** Starts the watch and returns its stop. It cancels its timer and its listener and ignores an answer that comes after. */
export function startSatWatch(deps: SatWatchDeps): () => void {
  let free: ReadonlySet<string> = new Set();
  // The tables already told, and so answered (Go or Not now): the device's own row says a table waits until the host opens it again, so it must not seed the free seats a second time. A table leaves the set when the list shows its seat free.
  const told = new Set<string>();
  // The tables the notice is off for (a private table while the player has made no choice), learned from the list: they are not asked about again until the app comes to the front.
  const quiet = new Set<string>();
  let stopped = false;
  let cancel: (() => void) | null = null;
  let asking = false;
  // Whether a look has shown which tables wait; the app coming to the front asks again.
  let seeded = false;

  const schedule = (): void => {
    cancel?.();
    cancel = stopped ? null : deps.later(() => void tick(), SAT_POLL_MS);
  };
  async function tick(): Promise<void> {
    if (stopped || asking) return;
    // Behind or hidden: no ask and no next tick; coming to the front looks again (`again`).
    if (!deps.active()) {
      cancel?.();
      cancel = null;
      return;
    }
    schedule();
    const looking = deps.looking();
    const waiting = deps.waiting().filter((code) => !told.has(code) && !quiet.has(code));
    if (!shouldWatch({ on: true, signedIn: true, seeded, known: [...free, ...waiting], looking })) return;
    asking = true;
    const rooms = await deps.list();
    asking = false;
    if (stopped || rooms === null) return;
    seeded = true;
    // The seats the device knew free (its rows) count as free too. The looking is read again after the answer: the player may have opened the waiting room while the ask was on its way.
    const choice = deps.choice();
    for (const room of rooms) if (!satNoticeOn(choice, room.isPublic)) quiet.add(room.code);
    const look = seatsTaken(new Set([...free, ...waiting].filter((code) => !quiet.has(code))), rooms.filter((room) => !quiet.has(room.code)), deps.looking());
    free = look.free;
    for (const room of rooms) if (room.other === null) told.delete(room.code);
    for (const sat of look.sat) {
      told.add(sat.code);
      // The next look asks again, so a seat that frees after this one is seen.
      seeded = false;
      deps.raise({ code: sat.code, scenarioId: sat.scenarioId, name: sat.name });
    }
  }

  // The app in front again, or the host in or out of a waiting room: what waits is looked at anew. A table told before stays told (the notice was answered) until its seat shows free again; a table told is never told twice for one player.
  const again = (): void => {
    seeded = false;
    quiet.clear();
    void tick();
  };
  const offFront = deps.onForeground(again);
  const offLooking = deps.onLooking(again);
  void tick();
  return () => {
    stopped = true;
    cancel?.();
    offFront();
    offLooking();
  };
}
