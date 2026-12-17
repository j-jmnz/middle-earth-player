// What this player shows the other seat (docs/design-system-table.md, Live signals): the card under a pointer or a resting finger, the card picked, the card open large and the card dragged with its point, as one
// `ViewSignal`. Pure. A card in a hand is named by `handPlace`: its instance only while Open hands is on. A card the table does not hold names nothing.
import { EMPTY_VIEW, handPlace, tablePlace, type Place, type ViewSignal } from "../../../campaign/online/protocol";
import type { ScenarioState } from "../../../play/store/store";

/** What the player's hand is on now. */
export type Shown = {
  /** The table store's selected card (a card picked or lifted). */
  selected: string | null;
  /** The card under a finger that rests. */
  rest: string | null;
  /** The card under the pointer (the web). */
  hover: string | null;
  /** The card open large. */
  open: string | null;
  /** The dragged card and its point, as shares of the canvas. */
  drag: { id: string; x: number; y: number } | null;
};

/** The place of a card by where it stands, or null when the table has no such card. */
export function placeOf(game: Pick<ScenarioState, "cards">, id: string | null, openHands: boolean): Place | null {
  const card = id === null ? undefined : game.cards[id];
  if (!card || id === null) return null;
  return card.zone === "hand" ? handPlace(id, openHands) : tablePlace(id);
}

// A share of the canvas to three decimals: a tenth of a percent is finer than a finger.
const share = (value: number): number => Math.round(Math.min(1, Math.max(0, value)) * 1000) / 1000;

export function viewOf(game: Pick<ScenarioState, "cards">, shown: Shown, openHands: boolean): ViewSignal {
  const drag = shown.drag ? placeOf(game, shown.drag.id, openHands) : null;
  const look = placeOf(game, shown.hover ?? shown.rest, openHands);
  const view: ViewSignal = {
    k: "v",
    // A dragged card is shown by its ghost: the ring of a look on the same card would double it.
    l: drag !== null ? null : look,
    p: placeOf(game, shown.selected, openHands),
    o: placeOf(game, shown.open, openHands),
    d: drag !== null && shown.drag ? { at: drag, x: share(shown.drag.x), y: share(shown.drag.y) } : null,
  };
  return view.l === null && view.p === null && view.o === null && view.d === null ? EMPTY_VIEW : view;
}
