// What the signal layer's Point and prepare rows do (docs/design-system-table.md, Live signals), for the card menu, the place menu and a screen reader's custom actions alike. A Point goes with its echo on this player's table, or
// with the line that says it did not go. Plain functions over what the layer holds, so the layer's effects list their inputs and nothing else.
import type { OnlineStore } from "../../../campaign/online";
import { CardPhraseSchema, tablePlace, type CardPhrase } from "../../../campaign/online/protocol";
import type { Spot } from "../../../play/layout/spots";
import { toggledCommit, type Prepared } from "../../../play/store/prepared";
import { menuRowsOf, type CardRow } from "../../../play/store/signal-facts";
import type { ReaderActions } from "../../../play/store/reader-actions";
import type { ReduceContext, ScenarioState, TableStore } from "../../../play/store/store";
import { pointAtPlaceRow, ROW_WORDS } from "../../../play/words/online/signals";
import { spotWords } from "./marks-of";
import type { PreparedHolder } from "./prepared";

export type Acts = {
  store: OnlineStore;
  table: TableStore;
  holder: PreparedHolder;
  /** The prepared answer now, and the round it would be made for. */
  held: Prepared | null;
  round: number;
  /** Shows this player's own Point for a moment, or says it did not go. */
  sent: (at: string, say?: CardPhrase) => void;
  refused: () => void;
};

export function pointCard(acts: Acts, cardId: string): void {
  const at = tablePlace(cardId);
  if (acts.store.point(at)) acts.sent(at);
  else acts.refused();
}

export function pointSpot(acts: Acts, spot: Spot): void {
  if (acts.store.pointSpot(spot)) acts.sent(spot);
  else acts.refused();
}

/** A fixed phrase on a card, with its echo on this player's table, or the line that says it did not go. */
export function sayCard(acts: Acts, cardId: string, say: CardPhrase): void {
  const at = tablePlace(cardId);
  if (acts.store.phrase(at, say)) acts.sent(at, say);
  else acts.refused();
}

/** What a row does on a card. */
export function runRow(acts: Acts, id: string, row: CardRow): void {
  const moment = acts.table.getState().moment?.seq ?? 0;
  if (row === "point") return pointCard(acts, id);
  const say = CardPhraseSchema.safeParse(row);
  if (say.success) return sayCard(acts, id, say.data);
  if (row === "clear") return acts.holder.set(null, moment);
  if (row === "defend") return acts.holder.set({ kind: "defend", cardId: id, round: acts.round }, moment);
  if (row === "commit" || row === "uncommit") return acts.holder.set(toggledCommit(acts.held, id, acts.round), moment);
}

/** The actions a screen reader has on the table: the card menu's rows but View the card (the reader's Show card is that), and Point at a zone's heading or a pile. */
export function readerActions(acts: Acts, game: ScenarioState, ctx: ReduceContext, seat: number, watching: boolean, names: readonly string[], phrases = false): ReaderActions {
  return {
    of: (id) => (game.cards[id] === undefined || game.cards[id]?.zone === "hand" ? [] : menuRowsOf(game, ctx, seat, id, watching, acts.held, phrases).filter((row) => row !== "view").map((row) => ({ name: row, label: ROW_WORDS[row] }))),
    run: (id, name) => runRow(acts, id, name as CardRow),
    ofSpot: (spot) => [{ name: "pointPlace", label: pointAtPlaceRow(spotWords(spot, names, seat)) }],
    runSpot: (spot, name) => (name === "pointPlace" ? pointSpot(acts, spot) : undefined),
  };
}
