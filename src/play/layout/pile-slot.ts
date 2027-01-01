// A pile's slot on the table: its top card or its back, its count and what it wears (docs/design-system-table.md, Piles). Pure.
import type { CardInstance } from "../../rules/core/state.ts";
import { pictureKey } from "../canvas/picture-key.ts";
import type { PileView } from "../store/selectors.ts";
import { SECOND_DECKS, SECOND_DISCARDS } from "../store/pile-ids.ts";
import type { CardSlot, PileViews, Rect, TablePiles } from "./layout.ts";
import { slotOf } from "./slots.ts";

export function pileSlot(view: PileView, rect: Rect, deckTop: CardInstance | null | undefined, deckShown?: CardInstance | null): CardSlot {
  const top = view.pile === "deck" ? (deckTop ?? deckShown ?? null) : view.top;
  const base: CardSlot = {
    ...rect,
    id: `pile:${view.pile}`,
    code: top?.code ?? "",
    zone: view.pile,
    kind: "pile",
    exhausted: false,
    faceDown: top == null,
    landscape: false,
    resources: 0,
    damage: 0,
    progress: 0,
    tilt: 0,
    count: view.ids.length,
    committed: false,
  };
  // A deck whose top card can be played (Gandalf) is that card: it is picked up and played like a card in the hand.
  const chained = view.pile === "deck" && (view.attached?.length ?? 0) > 0 ? { chained: true as const } : {};
  // The Uncharted deck is drawn as its top card's Lost Island side, never the real one; the Grotto deck as its top card's Grotto side, the side the players may look at (it never holds the Underwater side faceup).
  const lostIsland = (view.pile === "unchartedDeck" || view.pile === "grottoDeck") && top ? { picture: pictureKey(top) } : {};
  // The victory display: its top on the side it lies, the cards fanned behind it and its Victory points.
  const victory = view.pile === "victory" && top ? { picture: pictureKey(top), fan: (view.fan ?? []).map(pictureKey), points: view.points ?? 0 } : {};
  return view.pile === "deck" && deckTop ? { ...base, ...chained, id: deckTop.id, kind: "card" } : { ...base, ...chained, ...lostIsland, ...victory };
}

/** The encounter cards attached to a player's deck (Iron Shackles): they peek out above it and are drawn before it, so the label under the deck never covers them. */
export function attachedSlots(deck: PileView, rect: Rect, peek: number): CardSlot[] {
  const held = deck.attached ?? [];
  return held.map((attached, at) => ({ ...slotOf(attached, "play", "attachment", { x: rect.x, y: rect.y - (held.length - at) * peek, w: rect.w, h: rect.h }), onDeck: true as const }));
}

/** The places of the piles only some games have: the second slot's deck in its left place, its discard pile in the right one, and the victory display. */
export function secondPlaces(piles: PileViews, at: { deck: Rect; discard: Rect; victory: Rect }): Partial<TablePiles<Rect>> {
  const own = (ids: readonly (keyof TablePiles<Rect>)[], rect: Rect) => ids.filter((id) => piles[id]).map((id) => [id, rect] as const);
  return Object.fromEntries([...own(SECOND_DECKS, at.deck), ...own(SECOND_DISCARDS, at.discard), ...own(["victory"], at.victory)]);
}

/** The slots of those piles. */
export function secondSlots(piles: PileViews, places: Partial<TablePiles<Rect>>): CardSlot[] {
  return [...SECOND_DECKS, ...SECOND_DISCARDS, "victory" as const].flatMap((id) => {
    const view = piles[id];
    const rect = places[id];
    return view && rect ? [pileSlot(view, rect, undefined)] : [];
  });
}
