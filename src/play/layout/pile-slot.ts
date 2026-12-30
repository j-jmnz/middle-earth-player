// A pile's slot on the table: its top card or its back, its count and what it wears (docs/design-system-table.md, Piles). Pure.
import type { CardInstance } from "../../rules/core/state.ts";
import { pictureKey } from "../canvas/picture-key.ts";
import type { PileView } from "../store/selectors.ts";
import type { CardSlot, Rect } from "./layout.ts";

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
