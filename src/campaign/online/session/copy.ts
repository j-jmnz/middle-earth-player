// The copy of an online game a device keeps to open the table fast (docs/architecture.md, Online session, The stored copy). The room's log is the truth: the copy holds the deal, the entries the session applied
// and, for a repaired game, the state it starts from, so the table opens by replaying them and the session then resumes from the last number. The device writes it when the room has accepted an entry, never
// before. `active` is the game as a local save keeps it (`ActiveScenario`), for History, the run's facts and the update check that read a local game. Pure.
import type { Base, Deal, Entry, Seat } from "../protocol/index.ts";
import type { ActiveScenario } from "../../replay.ts";

import type { Session } from "./types.ts";

/** The scenario and difficulty of a game, as the room's picture names them. */
export interface GameName {
  scenarioId: string;
  difficulty: string | null;
  /** The resources each hero started with, for a house rule table only. */
  startingResources?: number;
}

export interface StoredCopy {
  version: 1;
  /** The room's code: the key of the copy on the device. */
  room: string;
  seat: Seat;
  deal: Deal;
  /** What the game is: the scenario and its difficulty as the room named them, so a table opened from the copy deals the same game (`SessionConfig.open`). */
  game: GameName;
  /** The game's start after a repair, as the room keeps it; null for a game that starts at the deal. */
  base: Base | null;
  /** The log after the start, in number order, as the room sent it: the entries the session applied. */
  entries: readonly Entry[];
  active: ActiveScenario;
  /** The seat whose device set the game's start after a repair, which the table says; null for a game never repaired. */
  setFrom: Seat | null;
}

/** The copy of the session as it stands, or null before the game is dealt or for a spectator. */
export function copyOf(s: Session): StoredCopy | null {
  if (!s.room || s.seat === null || !s.deal || !s.active) return null;
  const whole = s.applied - s.startN === s.entries.length;
  return { version: 1, room: s.room.code, seat: s.seat, deal: s.deal, game: { scenarioId: s.room.scenarioId, difficulty: s.room.difficulty, ...(s.room.startingResources !== undefined ? { startingResources: s.room.startingResources } : {}) }, base: s.base, entries: whole ? s.entries : s.entries.slice(0, s.applied - s.startN), active: s.active, setFrom: s.setFrom };
}
