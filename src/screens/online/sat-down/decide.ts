// When a player sits down at a table the host left (docs/architecture.md, Online session, The sat-down notice). Pure: the caller asks the account server for the player's tables and says which waiting room the player is looking at; this
// says which seats were free at the last look and now hold a player, so a notice is raised once for each. Change 8 (a public table that fills) reads the same decision.
import type { TableRow } from "../../account/answers";

/** The part of a listed table the decision reads. */
export type SeatedRoom = Pick<TableRow, "code" | "scenarioId" | "mySeat" | "state" | "other" | "isPublic">;

/** A player who sat down at the host's table. */
export interface SatDown {
  code: string;
  scenarioId: string;
  /** The player's display name, or null when they have none yet. */
  name: string | null;
  /** Whether the table is public: the default of the notice (`satNoticeOn`). */
  isPublic: boolean;
}

/**
 * Whether the sat-down notice is on for a table: the player's stored choice when they made one (it holds for every table), else on for a public table and off for a private one (user request, 2026-12-16). The
 * stored choice is `satDownNotice` of the device's settings, null until the player turns the switch.
 */
export const satNoticeOn = (choice: boolean | null, isPublic: boolean): boolean => choice ?? isPublic;

/** The codes of the host's tables whose second seat was free at the last look, with what to tell now. */
export interface SeatLook {
  free: ReadonlySet<string>;
  sat: readonly SatDown[];
}

/**
 * A table the player hosts whose second seat is free joins `free`; a table in `free` that now holds a player leaves it and is told, unless the player is looking at that waiting room (`looking`: the code of the waiting room
 * on screen while the app is in front, else null) or the game is dealt already (`playing`) or the table closed: nothing is left to go to. A table the list no longer holds leaves `free` with no notice. A table the player does not host is never told.
 */
export function seatsTaken(free: ReadonlySet<string>, rooms: readonly SeatedRoom[], looking: string | null): SeatLook {
  const next = new Set<string>();
  const sat: SatDown[] = [];
  for (const room of rooms) {
    if (room.mySeat !== 0) continue;
    if (room.other === null && room.state === "open") {
      next.add(room.code);
    } else if (free.has(room.code) && room.other !== null && room.state !== "playing" && room.state !== "closed" && room.code !== looking) {
      sat.push({ code: room.code, scenarioId: room.scenarioId, name: room.other.displayName, isPublic: room.isPublic });
    }
  }
  return { free: next, sat };
}

/**
 * Whether the app asks the account server for the tables now: the switch is not off (`on`: the stored choice is not false), the player is signed in, and either no look has seeded the free seats yet (the first look, and the first after the app comes to the front) or a table
 * known to wait for a player is not the waiting room on screen. `known` is the free seats of the last look and the device's own waiting rows.
 */
export function shouldWatch(args: { on: boolean; signedIn: boolean; seeded: boolean; known: readonly string[]; looking: string | null }): boolean {
  return args.on && args.signedIn && (!args.seeded || args.known.some((code) => code !== args.looking));
}
