// The last update of the table store that moved the game or the seat peeked at, for the canvas's card motion (card-motion.native.tsx;
// phase 26). The canvas diffs layouts, but which motion a new layout plays depends on what moved it: a peek is the same state drawn
// from another seat, a new state is the pair (the state before it, the state after it). A layout can move without a new update (a
// resize, a pick), and an update can move the game without moving the shown layout (a change that only touched the other seat's
// counts), so each update is used by the first new layout after it and by no other: a later peek never pops a stale change.
// The log also keeps the cards the intents revealed since the last layout was drawn (motion/reveal.ts): the table answers the windows after a
// send in the same tap, so the intent that revealed them is not always the last update.
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState } from "../../rules/core/state.ts";

import { revealsOf, type Reveal } from "./reveal.ts";

export type StoreUpdate = { n: number; prev: ScenarioState; next: ScenarioState };

/** What the log reads of the table store: the game, the seat peeked at and the last moment (store.ts, TableMoment). */
export type Noted = { game: ScenarioState; viewedSeat: number | null; moment?: { kind: "sent" | "undone"; after: ScenarioState; steps: readonly EngineStep[]; before?: ScenarioState } | null };

const NO_REVEALS: readonly Reveal[] = [];

export class UpdateLog {
  private latest: StoreUpdate;
  private used: number;
  private shown: readonly Reveal[] = NO_REVEALS;

  constructor(game: ScenarioState) {
    this.latest = { n: 0, prev: game, next: game };
    this.used = 0;
  }

  /** The store changed from `before` to `now`; nothing is kept for a change that moved neither the game nor the seat peeked at. */
  note(now: Noted, before: Noted): void {
    // A new moment: an accepted intent adds the cards it revealed; an Undo drops them, since the table went back.
    const moment = now.moment;
    if (moment && moment !== before.moment) this.shown = moment.kind === "sent" && moment.before ? [...this.shown, ...revealsOf(moment.before, moment.after, moment.steps).filter((reveal) => !this.shown.some((held) => held.cardId === reveal.cardId))] : NO_REVEALS;
    if (now.game === before.game && now.viewedSeat === before.viewedSeat) return;
    this.latest = { n: this.latest.n + 1, prev: before.game, next: now.game };
  }

  /** The update no layout has used yet, or null. */
  pending(): StoreUpdate | null {
    return this.latest.n > this.used ? this.latest : null;
  }

  /** The cards revealed since the last layout was drawn, in order. */
  reveals(): readonly Reveal[] {
    return this.shown;
  }

  /** The intent that revealed them brought no layout: no later layout shows them. */
  dropReveals(): void {
    this.shown = NO_REVEALS;
  }

  /** A new layout was drawn: the pending update and the reveals are used. */
  consume(): void {
    this.used = this.latest.n;
    this.shown = NO_REVEALS;
  }
}
