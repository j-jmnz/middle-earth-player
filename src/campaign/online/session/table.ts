// The online session's table: where the log starts, the replay of the held log from there, and the session's first state (docs/architecture.md, Online session). Pure.
import type { Base, Deal, Seat, Stamp } from "../protocol/index.ts";

import { openBase, freshActive, rebasedActive } from "./base.ts";
import type { GameName, StoredCopy } from "./copy.ts";
import type { Fault, LogRounds, Session, SessionConfig } from "./types.ts";

const NO_ROUNDS: LogRounds = { earlier: [], roundSteps: [] };

/** The session before any socket: it has no table until the room says the game is dealt (or a copy brings the deal). */
export function emptySession(config: SessionConfig): Session {
  return {
    config, up: false, joined: false, everJoined: false, seat: null, room: null, deal: null, start: null, startN: 0, base: null, entries: [], applied: 0, confirmed: null, shown: null, active: null, stack: [], rounds: NO_ROUNDS, tail: {},
    pending: null, held: null, resumed: false, rebuilding: false, stamp: "same", replay: null, mismatchAt: null, reported: false, resultSent: false, repair: null, copySent: null, setFrom: null, stop: null,
    mustUpdate: null, ended: null, faults: [], counter: 0, resumeAt: null,
  };
}

/** The numbers the held log reaches: its last entry's number, or the start's. */
export const heldOf = (s: Pick<Session, "startN" | "entries">): number => s.startN + s.entries.length;

/** Every entry held is applied and every page of the resume arrived. */
export const caughtUp = (s: Session): boolean => s.resumed && s.applied === heldOf(s) && !s.rebuilding;

/** The stamp of this build, as the room keeps it. */
export const stampOf = (config: SessionConfig): Stamp => ({ engine: config.stamp.engine, world: config.stamp.world.toString(36) });

export const fault = (s: Session, found: Fault): Session => (s.faults.some((one) => one.kind === found.kind && one.n === found.n) ? s : { ...s, faults: [...s.faults, found] });

/** A table that opens on a deal, or on a repair's state copy of it, with an empty log. A deal the session cannot open, or a copy that fails the check, stops it and says why. */
export function startOver(s: Session, deal: Deal, base: Base | null, game?: GameName): Session {
  const common = { ...s, deal, entries: [], pending: null, stack: [], rounds: NO_ROUNDS, tail: {}, held: null, rebuilding: false, replay: null, mismatchAt: null, reported: false, repair: null, copySent: null };
  if (base) {
    const opened = openBase(base, s.config);
    if (!opened.ok) return fault({ ...common, start: null, startN: 0, base: null, applied: 0, confirmed: null, shown: null, active: null, stop: "check" }, { kind: "check", n: base.n, reason: opened.reason });
    return { ...common, base, start: opened.state, startN: base.n, applied: base.n, confirmed: opened.state, shown: opened.state, active: rebasedActive(s.config, deal.seed, opened), setFrom: 0 };
  }
  try {
    const opened = s.config.open(deal, s.room, game);
    return { ...common, base: null, start: opened, startN: 0, applied: 0, confirmed: opened, shown: opened, active: freshActive(s.config, deal.seed), setFrom: null };
  } catch (error) {
    return fault({ ...common, start: null, startN: 0, base: null, applied: 0, confirmed: null, shown: null, active: null, stop: "check" }, { kind: "open", n: null, reason: error instanceof Error ? error.message : String(error) });
  }
}

/** The same table replayed from its start through the entries held. Digests and checks wait until it ends. */
export function rebuild(s: Session): Session {
  if (!s.start || !s.deal) return s;
  const fresh = startOver(s, s.deal, s.base);
  return { ...fresh, entries: s.entries, rebuilding: s.entries.length > 0, repair: s.repair, copySent: s.copySent, reported: s.reported };
}

/** Whether a deal is the one the session already holds. */
export function sameDeal(a: Deal | null, b: Deal): boolean {
  return a !== null && a.seed === b.seed && JSON.stringify(a.decks) === JSON.stringify(b.decks);
}

/** The session a stored copy gives: the deal and the base are opened, the entries wait to be applied, and nothing is trusted until the room answers the resume. */
export function sessionFromCopy(config: SessionConfig, copy: StoredCopy): Session {
  const empty = { ...emptySession(config), seat: copy.seat as Seat };
  const started = startOver(empty, copy.deal, copy.base, copy.game);
  return { ...started, entries: copy.entries, rebuilding: false, setFrom: copy.setFrom };
}
