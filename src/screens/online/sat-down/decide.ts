// When a player sits down at a table the host left (docs/architecture.md, Online session, The sat-down notice). Pure: the caller asks the account server for the player's tables and says which waiting room the player is looking at; this
// says which seats were free at the last look and now hold a player, so a notice is raised once for each. Change 8 (a public table that fills) reads the same decision.
import type { TableRow } from "../../account/answers";

/** The part of a listed table the decision reads. */
export type SeatedRoom = Pick<TableRow, "code" | "scenarioId" | "mySeat" | "state" | "other">;

/** A player who sat down at the host's table. */
export interface SatDown {
  code: string;
  scenarioId: string;
  /** The player's display name, or null when they have none yet. */
  name: string | null;
}

/** The codes of the host's tables whose second seat was free at the last look, with what to tell now. */
export interface SeatLook {
  free: ReadonlySet<string>;
  sat: readonly SatDown[];
}

/**
 * A table the player hosts whose second seat is free joins `free`; a table in `free` that now holds a player leaves it and is told, unless the player is looking at that waiting room (`looking`: the code of the waiting room
 * on screen while the app is in front, else null). A table the list no longer holds leaves `free` with no notice. A table the player does not host is never told.
 */
export function seatsTaken(free: ReadonlySet<string>, rooms: readonly SeatedRoom[], looking: string | null): SeatLook {
  const next = new Set<string>();
  const sat: SatDown[] = [];
  for (const room of rooms) {
    if (room.mySeat !== 0) continue;
    if (room.other === null && room.state === "open") {
      next.add(room.code);
    } else if (free.has(room.code) && room.other !== null && room.code !== looking) {
      sat.push({ code: room.code, scenarioId: room.scenarioId, name: room.other.displayName });
    }
  }
  return { free: next, sat };
}

/** Whether the app asks the account server for the tables now: the switch is on, the player is signed in, and a table of the device waits for a player that the player is not looking at. */
export function shouldWatch(args: { on: boolean; signedIn: boolean; waiting: readonly string[]; looking: string | null }): boolean {
  return args.on && args.signedIn && args.waiting.some((code) => code !== args.looking);
}
