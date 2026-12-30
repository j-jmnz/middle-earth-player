// The table's screen state. Zustand holds the latest reducer result so each subscriber selects the slice it draws; the
// reducer is the only writer of the game (docs/architecture.md, State). A dispatch that the reducer refuses leaves the game
// as it was and keeps the reason, so a drop moves nothing until it is accepted. legalIntents runs once per accepted intent
// (every accepted intent is a new window), and drop targets are computed for the selected card only. Undo goes back to the
// state before an accepted intent while that intent showed no hidden card (undo-history.ts).
import { createStore, type StoreApi } from "zustand/vanilla";

import { legalIntents, reduce, type EngineStep, type LegalIntent, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../rules/engine/reduce.ts";

import { deckTopFaceUp } from "../../rules/player/deck-play.ts";
import { isWindowOf } from "../../rules/engine/sender.ts";
import { clashesOf } from "./clash.ts";
import { stampVale } from "../readouts/against-the-shadow/vale-steps.ts";
import { carryHidden } from "../readouts/against-the-shadow/blood-steps.ts";
import { keptPeek, peekSeat } from "./peek.ts";
import { nextSeen, NONE_SEEN, type SeenCards } from "./seen-top.ts";
import { afterDraw, NO_ORDERS, withOrder, type HandOrders } from "./hand-order.ts";
import { draggableIds, dropTargets, type DropTarget } from "./selection.ts";
import { endGate, leaveGate, nextGate, NO_SPOTLIGHT, type SpotlightGate } from "../spotlight/gate.ts";
import { type RoundNotes } from "./log/round-notes.ts";
import { finishedRound, nextRounds, roundsOf, type RoundLog, type Rounds } from "./log/rounds.ts";
import { nextUndoable, type Undoable } from "./undo-history.ts";

// The engine types the screens hold. src/screens reaches the reducer only through src/play and src/campaign.
export type { EngineStep, LegalIntent, PlayerIntent, ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";
// An effect record by its id (src/screens may not import src/rules).
export { effectById } from "../../rules/windows/listen.ts";
export { playIntoRule } from "../../rules/families/attachments/play.ts";

// The cards a row folded into its stack (row-fold.ts), as the canvas laid the table out: the table's pick reads them (a folded card is not on the table), and the row list shows them.
export type RowFolds = { staging: readonly string[]; engaged: readonly string[] };
export const NO_ROW_FOLDS: RowFolds = { staging: [], engaged: [] };

export type TableState = {
  game: ScenarioState;
  legal: readonly LegalIntent[];
  draggable: readonly string[];
  // The seats that play with the top card of their deck faceup (Gandalf, 142002:A:1): the table shows that card on the deck, playable now or not.
  faceUpDecks: readonly number[];
  // The cards of the encounter deck and the player decks that players know, still there and not shuffled since: a pile shows its top one face up (seen-top.ts).
  seen: SeenCards;
  // The engine steps of the round on the table, oldest first, for the log sheet.
  roundSteps: readonly EngineStep[];
  // What the Log keeps beside them (round-notes.ts): the phases, the player's moves and the table the round started on.
  roundNotes: RoundNotes;
  // The finished rounds of the game, oldest first, for the Log's earlier rounds (rounds.ts). The same array until a round ends or an Undo goes back over its end.
  earlier: readonly RoundLog[];
  selected: string | null;
  targets: readonly DropTarget[];
  // Why the reducer refused the last intent. Cleared by the next accepted one.
  refusal: string | null;
  // What the last change of the table was, for the outcome banner; `seq` moves with each. "sent": an accepted intent, the
  // state before it and the engine steps it ran. "undone": the intent Undo took back, the state it had made and its steps.
  moment: TableMoment | null;
  // The last moment that had something to show (an engine step, or an undo), for the banner: a pass that only closes a
  // window (one the table passed for the player) leaves the banner of the moment before it up.
  shown: TableMoment | null;
  // The states Undo can go back to, oldest first.
  history: readonly Undoable[];
  // The heroes a destroy step named over the whole game, kept with each accepted intent and dropped with an Undo: the outcome tells them from the heroes that left play with an eliminated player (campaign/report.ts).
  destroyedHeroes: ReadonlySet<string>;
  // The combat spotlight of the moment in `shown`: the attacks it resolved, and whether the canvas is still playing them
  // (spotlight/gate.ts). The banner, the settle after a new moment and the card motions wait for it; it holds no rule.
  spotlight: SpotlightGate;
  // Whether an intent revealed cards that the canvas has not finished showing, one after the other (motion/reveal.ts). The last move's line
  // and the Quest advance screen wait for it (motion/reveal-hold.ts). An accepted intent with a `reveal` step sets it; the canvas clears it
  // when the run ends, a touch finishes it or the state shows none, and the reader table clears it at once. It holds no rule and gates no intent.
  revealing: boolean;
  // The seat the player is peeking at in two-handed play (peek.ts), or null: UI-only, never the engine's and never in the save. It is
  // null when the table opens and returns to null with every new state (a new moment, so also a new sheet key or acting seat).
  viewedSeat: number | null;
  // The order the player keeps each seat's hand in (hand-order.ts): only how the hand is drawn, never the engine's. Kept on this device beside the save (screens/session/hand-orders.ts), not in it.
  handOrders: HandOrders;
  // The cards the staging row and the engagement row folded away, written by the canvas when it lays the table out (UI-only, never in the save).
  rowFolds: RowFolds;
  // Whether the canvas laid the table out crowded in the Full cards look (layout.ts, `crowded`), and where the notice that suggests Portraits stands in this game: idle (not shown yet), open (shown, not answered) or done (answered, or never again in this game). UI-only, never in the save.
  crowded: boolean;
  portraitsHint: "idle" | "open" | "done";
  // Whether the table opened on a save that had intents already (a resumed local game, not a new deal nor an online table): the quest screen the table opens on
  // then says Continue, not Begin (quest-advance.ts, advanceButton). Set once when the store is built.
  resumed: boolean;
  // Whether the table opened on an Undo a result screen made (TableInput.landed). Set once when the store is built.
  landed: boolean;
  // The seat this device plays at an online table (`TableInput.online`), or null in local play. The table draws this seat and its hand, and a peek is a look at the other seat's area, never its hand.
  mySeat: number | null;
  // Online only: the engine asks the other seat (or no one), so the dock says whose decision it is and nothing on the table answers it. Always false in local play.
  watching: boolean;
  // Online only: this device watches the table and holds no seat. UI-only; always false in local play.
  spectating: boolean;
  // The seats' display names at an online table, by seat; empty in local play.
  seatNames: readonly string[];
  // Online only: the table's Open hands option (the room's, `OnlineSnapshot.openHands`). While it is on, a peek at the other seat shows that seat's hand face up, to read only. UI-only; always false in local play.
  openHands: boolean;
};

export type TableActions = {
  // The canvas says which cards its rows folded; the same lists leave the state as it was.
  setRowFolds: (folds: RowFolds) => void;
  setCrowded: (on: boolean) => void;
  // The player ordered a seat's hand: its ids in their order, or an empty list for the hand as drawn.
  setHandOrder: (seat: number, order: readonly string[]) => void;
  setPortraitsHint: (phase: TableState["portraitsHint"]) => void;
  // `accepted` is called the moment the reducer accepts the intent, before the table's next state is built and the save is written, so a
  // haptic tick for an accepted intent does not wait for them. It is not called for a refused one.
  dispatch: (intent: PlayerIntent, accepted?: () => void) => boolean;
  // Goes back to the state before the last intent that can be taken back. False when there is none.
  undo: () => boolean;
  select: (cardId: string | null) => void;
  // Online: the room's table moved. The table shows `game` as it is now: the engine steps of the move that brought it (`steps`, the player's own or the other player's, for the banner) and the flags the online store reads (`adoptOnline`).
  adopt: (game: ScenarioState, now: OnlineNow) => void;
  // Online: the room's Open hands option changed (or was first read).
  setOpenHands: (on: boolean) => void;
  // Peek at a seat's whole area, or null to go back to the acting seat. A seat that is not a peek (the acting seat, one outside the
  // game, any seat in a solo game) is null. The acting seat does not change.
  peek: (seat: number | null) => void;
  clearRefusal: () => void;
  // The table refused a play before it reached the reducer (why.ts, cannotPay): the reason shows as a refusal does.
  refuse: (reason: string) => void;
  // The spotlight finished ("done") or was skipped by a tap (the default); for the moment `seq`, else the current one. A gate that
  // already ended stays as it was.
  endSpotlight: (how?: "done" | "skipped", seq?: number) => void;
  // The last attack of the spotlight has begun to go back.
  leaveSpotlight: (seq?: number) => void;
  // The table shows the revealed cards in turn (`true`, the canvas as its clock starts), or has finished or shows none.
  setRevealing: (on: boolean) => void;
};

export type TableStore = StoreApi<TableState & TableActions>;

/** What the online store tells the table with a new state: the moves the room sent (the last one's steps are the banner's), the seats' names, whether the player's last move can be taken back, and the rounds of the room's log up to the table shown (`rounds`; without it the table folds the last move's steps itself). */
export type OnlineNow = { moves: readonly { intent: PlayerIntent; steps: readonly EngineStep[] }[]; names: readonly string[]; undoable: PlayerIntent | null; rounds?: Rounds | null };

/** The online table's send side: the table's intents go to the room through these, never to the reducer alone. Each returns why a move did not go, or null when it did. */
export type OnlineSend = {
  seat: number;
  /** A spectator: `seat` is only the seat the table shows first, no move is the viewer's, and a hand shows only while Open hands is on. */
  spectator?: boolean;
  names: readonly string[];
  send: (intent: PlayerIntent) => string | null;
  /** Resign is a proposal: the room needs the other player's OK. */
  resign: () => string | null;
  undo: () => string | null;
  /** Settings, Back to your area on your turn: read at each move, so a change applies at once. Off (or absent), a look at the other player's area stays through every move. */
  peekReturn?: () => boolean;
};

// `after`: the state the moment made (the game right after the intent, or right after the undo), so the banner reads it even
// once later passes have moved the game on.
// `ended`: the round this intent finished, with its steps and the table it left, for the round summary.
export type TableMoment =
  | { seq: number; kind: "sent"; before: ScenarioState; after: ScenarioState; steps: readonly EngineStep[]; ended?: { round: number; steps: readonly EngineStep[]; table: ScenarioState } }
  | { seq: number; kind: "undone"; intent: PlayerIntent; left: ScenarioState; after: ScenarioState; steps: readonly EngineStep[] };

/** What the table keeps of the intents sent so far: the log, round by round, the states Undo can go back to and the heroes destroyed (`destroyedHeroes`, none when a caller gives none), and the encounter deck's cards a look showed (`seen`, none likewise). */
export type Kept = Rounds & { history: readonly Undoable[]; destroyedHeroes?: ReadonlySet<string>; seen?: SeenCards };

function withDestroyed(held: ReadonlySet<string> | undefined, more: readonly string[]): ReadonlySet<string> {
  return more.length === 0 && held ? held : new Set([...(held ?? []), ...more]);
}

/** The heroes in play before an intent that its steps destroy. */
export function heroesDestroyed(before: ScenarioState, steps: readonly EngineStep[]): string[] {
  return steps.flatMap((step) => (step.kind === "destroy" && before.cards[step.targetId]?.zone === "heroes" ? [step.targetId] : []));
}

/**
 * One more accepted intent folded into what the table keeps. The store calls it for each intent sent, and reopening a save
 * calls it for each intent replayed, so both keep the same log and the same Undo list.
 */
export function keepIntent(kept: Kept, before: ScenarioState, after: ScenarioState, given: readonly EngineStep[], intent: PlayerIntent, ctx?: ReduceContext): Kept {
  const steps = carryHidden(given, before, after);
  return {
    ...nextRounds(kept, before, after, steps, ctx, intent),
    history: nextUndoable(kept.history, after, { before, ...roundsOf(kept), intent, steps: stampVale(steps, before), seen: kept.seen }),
    seen: nextSeen(kept.seen ?? NONE_SEEN, before, after),
    destroyedHeroes: withDestroyed(kept.destroyedHeroes, heroesDestroyed(before, steps)),
  };
}

export type TableInput = {
  ctx: ReduceContext;
  game: ScenarioState;
  roundSteps?: readonly EngineStep[];
  roundNotes?: RoundNotes;
  earlier?: readonly RoundLog[];
  history?: readonly Undoable[];
  destroyedHeroes?: ReadonlySet<string>;
  seen?: SeenCards;
  // The table opened on an Undo a result screen made (the table route's `landing` param): no quest screen over it, and the table answers nothing until the player's next send.
  landed?: boolean;
  // Called after the reducer accepts an intent, with the state it returned. The screen writes the intent to the save here.
  onCommit?: (intent: PlayerIntent, game: ScenarioState) => void;
  // Called after an undo with the state it went back to and the state it left: the screen drops the last intent from the save and takes back what the left state wrote.
  onUndo?: (game: ScenarioState, left: ScenarioState) => void;
  // An online table (src/campaign/online): the intents go to the room, and the table follows the states it gives back (`adopt`). Nothing is written to a save from here.
  online?: OnlineSend;
};

function windowState(game: ScenarioState, ctx: ReduceContext): Pick<TableState, "legal" | "draggable" | "faceUpDecks"> {
  const legal = legalIntents(game, ctx);
  const faceUpDecks = game.seats.slice(0, game.seatCount).flatMap((_, seat) => (deckTopFaceUp(game, seat, ctx) ? [seat] : []));
  return { legal, draggable: draggableIds(game, ctx, legal), faceUpDecks };
}

export function createTableStore(input: TableInput): TableStore {
  const { ctx, online } = input;
  // The player's own move the room has not shown yet: its state before and its steps, for the banner when the room's table brings the state it made.
  let own: { before: ScenarioState; intent: PlayerIntent; steps: readonly EngineStep[] } | null = null;
  let undoing = false;
  const watches = (game: ScenarioState): boolean => online != null && (online.spectator === true || !isWindowOf(game, online.seat));
  // The table on a new game: its window, nothing picked or dragged, no refusal, no peek.
  const showing = (game: ScenarioState) => ({ game, ...windowState(game, ctx), selected: null, targets: [], refusal: null, viewedSeat: null });
  return createStore<TableState & TableActions>()((set, get) => ({
    game: input.game,
    ...windowState(input.game, ctx),
    ...roundsOf({ earlier: input.earlier ?? [], roundSteps: input.roundSteps ?? [], roundNotes: input.roundNotes }),
    selected: null,
    targets: [],
    refusal: null,
    moment: null,
    shown: null,
    landed: input.landed === true,
    mySeat: online?.seat ?? null,
    watching: watches(input.game),
    spectating: online?.spectator === true,
    seatNames: online?.names ?? [],
    openHands: false,
    history: input.history ?? [],
    destroyedHeroes: input.destroyedHeroes ?? new Set(),
    seen: input.seen ?? NONE_SEEN,
    spotlight: NO_SPOTLIGHT,
    revealing: false,
    viewedSeat: null,
    handOrders: NO_ORDERS,
    rowFolds: NO_ROW_FOLDS,
    crowded: false,
    portraitsHint: "idle",
    resumed: online == null && ((input.roundSteps?.length ?? 0) > 0 || (input.history?.length ?? 0) > 0),
    setRevealing: (on) => {
      if (get().revealing !== on) set({ revealing: on });
    },
    setRowFolds: (folds) => {
      const now = get().rowFolds;
      const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id, at) => id === b[at]);
      if (same(now.staging, folds.staging) && same(now.engaged, folds.engaged)) return;
      set({ rowFolds: folds });
    },
    setCrowded: (on) => {
      if (get().crowded !== on) set({ crowded: on });
    },
    setHandOrder: (seat, order) => set({ handOrders: withOrder(get().handOrders, seat, order) }),
    setPortraitsHint: (phase) => {
      if (get().portraitsHint !== phase) set({ portraitsHint: phase });
    },
    setOpenHands: (on) => {
      if (get().openHands !== on) set({ openHands: on });
    },
    adopt: (game, now) => {
      const held = get();
      const watching = watches(game);
      if (game === held.game) {
        // The same table: only the flags and the names can have moved.
        if (watching !== held.watching || now.names !== held.seatNames) set({ watching, seatNames: now.names });
        return;
      }
      const before = held.game;
      const steps = undoing ? [] : (own?.steps ?? now.moves.at(-1)?.steps ?? []);
      const intent = own?.intent ?? now.moves.at(-1)?.intent ?? null;
      const wasUndo = undoing;
      const state = own?.before;
      // Whether the update holds exactly one move: only then does the window before it say which seat made it (seen-top.ts, SeenUpdate).
      const alone = own ? now.moves.length === 0 || (now.moves.length === 1 && JSON.stringify(now.moves[0]?.intent) === JSON.stringify(own.intent)) : now.moves.length === 1;
      own = null;
      undoing = false;
      const seq = (held.moment?.seq ?? 0) + 1;
      const crossed = game.round !== before.round && before.round > 0;
      const rounds = now.rounds ?? (wasUndo ? held : nextRounds(held, before, game, steps, ctx, intent));
      const moment: TableMoment | null = wasUndo && state ? null : intent == null && steps.length === 0 ? null : { seq, kind: "sent", before, after: game, steps, ...(crossed ? { ended: finishedRound(rounds, before, game, steps) } : {}) };
      const undone: TableMoment | null = wasUndo ? { seq, kind: "undone", intent: held.history.at(-1)?.intent ?? { type: "Pass" }, left: before, after: game, steps: held.history.at(-1)?.steps ?? [] } : null;
      const shown = undone ?? moment;
      const shows = undone != null || steps.length > 0 || crossed;
      set({
        ...showing(game),
        // An online table keeps the area the player looks at through the moves (peek.ts, keptPeek); a local table goes back to the acting seat.
        viewedSeat: keptPeek({ online: online != null, spectating: held.spectating, viewed: held.viewedSeat, waited: held.watching, waits: watching, back: online?.peekReturn?.() === true }),
        watching,
        seatNames: now.names,
        handOrders: wasUndo ? held.handOrders : afterDraw(held.handOrders, before, game),
        ...roundsOf(rounds),
        seen: nextSeen(held.seen, before, game, alone ? "one" : "several"),
        history: now.undoable ? [{ before, ...roundsOf(held), intent: now.undoable, steps }] : [],
        moment: shown ?? held.moment,
        shown: shows && shown ? shown : held.shown,
        spotlight: undone ? endGate(held.spotlight, "skipped") : shows && moment ? nextGate(held.spotlight, moment.seq, clashesOf(before, game, steps, ctx.cards), before, game) : held.spotlight,
        revealing: undone ? false : held.revealing || steps.some((step) => step.kind === "reveal"),
      });
    },
    dispatch: (intent, accepted) => {
      const before = get().game;
      if (online) {
        if (get().watching) {
          set({ refusal: get().spectating ? "You are watching, so you cannot make a move." : "It is not your turn to answer." });
          return false;
        }
        if (intent.type === "Resign") {
          const refused = online.resign();
          set({ refusal: refused });
          if (refused === null) accepted?.();
          return refused === null;
        }
        const tried = reduce(before, intent, ctx);
        if (!tried.ok) {
          set({ refusal: tried.reason });
          return false;
        }
        own = { before, intent, steps: carryHidden(tried.steps, before, tried.state) };
        const refused = online.send(intent);
        if (refused !== null) {
          own = null;
          set({ refusal: refused });
          return false;
        }
        accepted?.();
        return true;
      }
      const result = reduce(before, intent, ctx);
      if (!result.ok) {
        set({ refusal: result.reason });
        return false;
      }
      accepted?.();
      // A choice of The Blood of Gondor that moved a hidden card and returned no step still shows (blood-steps.ts).
      const steps = carryHidden(result.steps, before, result.state);
      // The banner words the steps as the log does: The Morgul Vale's notes on them (vale-steps.ts) are applied first, and any other game's steps stay as they are.
      const told = stampVale(steps, before);
      // A round ends with its refresh: setup (round 0) ends with no summary.
      const crossed = result.state.round !== before.round && before.round > 0;
      const kept = keepIntent(get(), before, result.state, steps, intent, ctx);
      const ended = crossed ? { ended: finishedRound(kept, before, result.state, steps) } : {};
      const moment: TableMoment = { seq: (get().moment?.seq ?? 0) + 1, kind: "sent", before, after: result.state, steps: told, ...ended };
      const shows = steps.length > 0 || crossed;
      set({
        ...showing(result.state),
        ...kept,
        handOrders: afterDraw(get().handOrders, before, result.state),
        moment,
        shown: shows ? moment : get().shown,
        // The attacks this moment resolved play on the canvas before its banner; a pass that shows nothing, or a moment with no attacks
        // while the last one's still wait to play, leaves the last gate be (gate.ts, nextGate).
        spotlight: shows ? nextGate(get().spotlight, moment.seq, clashesOf(before, result.state, steps, ctx.cards), before, result.state) : get().spotlight,
        // The moments the table answers after it in the same tap leave it be.
        revealing: get().revealing || steps.some((step) => step.kind === "reveal"),
      });
      input.onCommit?.(intent, result.state);
      return true;
    },
    undo: () => {
      const { history, game, moment } = get();
      const last = history[history.length - 1];
      if (!last) return false;
      if (online) {
        undoing = true;
        const refused = online.undo();
        if (refused !== null) {
          undoing = false;
          set({ refusal: refused });
          return false;
        }
        return true;
      }
      const undone: TableMoment = { seq: (moment?.seq ?? 0) + 1, kind: "undone", intent: last.intent, left: game, after: last.before, steps: last.steps };
      set({
        ...showing(last.before),
        ...roundsOf(last),
        history: history.slice(0, -1),
        seen: last.seen ?? get().seen,
        destroyedHeroes: new Set([...get().destroyedHeroes].filter((id) => !heroesDestroyed(last.before, last.steps).includes(id))),
        moment: undone,
        shown: undone,
        // Undo takes the attack back: nothing is replayed, and one still playing ends.
        spotlight: endGate(get().spotlight, "skipped"),
        revealing: false,
      });
      input.onUndo?.(last.before, game);
      return true;
    },
    select: (cardId) => {
      const { game, legal, selected } = get();
      if (cardId === selected) return;
      set({ selected: cardId, targets: cardId ? dropTargets(game, ctx, legal, cardId) : [] });
    },
    peek: (seat) => {
      const viewedSeat = peekSeat(get().game, seat, online?.seat);
      if (viewedSeat !== get().viewedSeat) set({ viewedSeat });
    },
    clearRefusal: () => set({ refusal: null }),
    refuse: (reason) => set({ refusal: reason }),
    endSpotlight: (how = "skipped", seq) => {
      const gate = endGate(get().spotlight, how, seq);
      if (gate !== get().spotlight) set({ spotlight: gate });
    },
    leaveSpotlight: (seq) => {
      const gate = leaveGate(get().spotlight, seq);
      if (gate !== get().spotlight) set({ spotlight: gate });
    },
  }));
}
