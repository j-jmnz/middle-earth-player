// The small wiring the table view hands its pieces (src/screens/table/view.tsx), kept here beside use-table-choice.ts: the printed facts the zone selectors and the look strip read, the card
// preview opener, what a tap on a pile does (a discard pile's list, a fold stack's row list, the Iron Shackles card on a deck, the Grotto deck's top card, a deck's list), the Heading dial and the Island Map chip the top bar shows. Nothing here changes the game.
import { useCallback, useMemo } from "react";

import type { Reading } from "./reading.ts";
import { cardCopies } from "../store/deck-contents.ts";
import { pileOfSeat } from "../store/pile-ids.ts";
import { opensList, shownSeat, type PileId } from "../store/selectors.ts";
import { deckOpens } from "../store/seen-top.ts";
import { successOf } from "../choice/sea-sheets.ts";
import type { HeadingStep } from "../dream-chaser/heading.ts";
import type { ReduceContext, ScenarioState, TableStore } from "../store/store.ts";
import { headingReadout } from "../readouts/widgets.ts";
import { islandReadout, type IslandReadout } from "../dream-chaser/island-table.ts";
import { zoneFactsOf } from "../store/zone-facts.ts";

/** A card shown large, and the cards listed with it that are not on the table (the Look window's). `key`: the preview that stays open while it steps through the hand, so it does not grow in again for each card. */
export type PreviewTarget = { id: string; extra: readonly string[]; key?: string };

/** The Heading dial the top bar draws: the engine's step, and a tap that opens the Heading card's preview. Null while no Heading card is in play. */
export type HeadingDialProps = { step: HeadingStep; onPress: () => void };

/** The card on top of the Grotto deck, which a tap or a long press on the pile opens: read on the Grotto side it lies on, never turned (dcce.grotto-deck). */
export function grottoTop(game: ScenarioState): string | undefined {
  return game.uncharted?.grotto === true ? game.uncharted.deck[0] : undefined;
}

export function useTableWiring({ store, ctx, game, setReading, setPreview }: { store: TableStore; ctx: ReduceContext; game: ScenarioState; setReading: (reading: Reading) => void; setPreview: (target: PreviewTarget) => void }) {
  // What the zone selectors read of a printing (ships first, the fold order of staging) and the success symbols a look marks (the engine counts the same printed symbols).
  const facts = useMemo(() => zoneFactsOf(ctx.cards), [ctx]);
  const success = useCallback((code: string) => successOf(ctx.cards, code), [ctx]);
  const onPreview = useCallback((id: string, extra: readonly string[] = []) => setPreview({ id, extra }), [setPreview]);
  // A discard pile or the victory display opens its list; a fold stack says which row it folds (row-fold.ts): its list opens on a tap or a long press; a deck with an encounter card attached to it (Iron Shackles,
  // 01105:A:1) opens that card, whose preview says what it does; a player or encounter deck whose top cards the player knows (store/seen-top.ts) opens the panel that lists them, and one the seat plays with its top card
  // faceup (Gandalf, 142002:A:1), with nothing known under it, that card. Any other player or encounter deck opens its deck list: the cards it holds in the game, not where they are or in what order (store/deck-contents.ts; docs/brief.md, Deck lists).
  const onPile = useCallback(
    (tapped: string) => {
      // At the table that shows both players a seat's own pile names its seat, and its list is that seat's (store/pile-ids.ts).
      const { pile: id, seat: owner } = pileOfSeat(tapped);
      const whose = owner == null ? {} : { seat: owner };
      if (id === "staging" || id === "engaged") return setReading({ kind: "row", row: id, ...whose });
      if (opensList(id as PileId)) return setReading({ kind: "pile", pile: id as PileId, ...whose });
      const { game: now, viewedSeat, mySeat } = store.getState();
      // The Grotto deck's top card is free to read: a tap or a long press opens its preview, which shows the Grotto side it lies on and never the Underwater side behind it (dcce.grotto-deck).
      const grotto = id === "grottoDeck" ? grottoTop(now) : undefined;
      if (grotto) return setPreview({ id: grotto, extra: [] });
      const seat = owner ?? shownSeat(now, viewedSeat, mySeat);
      const shackles = id === "deck" ? now.seats[seat]?.deckAttached?.[0] : undefined;
      if (shackles) return setPreview({ id: shackles, extra: [] });
      if (id !== "deck" && id !== "encounterDeck") return;
      const opens = deckOpens(store.getState(), id, seat);
      const top = opens === "card" ? now.seats[seat]?.deck[0] : undefined;
      if (top) return setPreview({ id: top, extra: [] });
      setReading({ kind: opens === "top" ? "deckTop" : "deckList", deck: id, ...whose });
    },
    [store, setReading, setPreview],
  );
  // What Details hands the card screen: the code, and how many copies of the card the game holds (cardCopies), counted at the tap.
  const detailsOf = useCallback(
    (code: string, id?: string) => {
      const { game: now, viewedSeat, mySeat } = store.getState();
      const copies = cardCopies(now, ctx, code, shownSeat(now, viewedSeat, mySeat), id);
      return copies ? { code, copies: String(copies.count), copiesIn: copies.deck } : { code };
    },
    [store, ctx],
  );
  // The Heading dial, after the seat dials, while the Heading card is in play: a tap opens the card's preview (it never changes the dial).
  const headingNow = useMemo(() => headingReadout(game), [game]);
  const headingStep = headingNow?.step ?? null;
  const headingCard = headingNow?.cardId ?? null;
  const headingDial = useMemo((): HeadingDialProps | null => (headingStep ? { step: headingStep, onPress: () => (headingCard ? onPreview(headingCard) : undefined) } : null), [headingStep, headingCard, onPreview]);
  // The Island Map's chip, right after the seat dials, while the game has a map (dcce.island-map): a tap opens the map panel.
  const island = useMemo((): IslandReadout | null => islandReadout(game, ctx.cards), [game, ctx]);
  return { facts, success, onPreview, onPile, detailsOf, headingDial, island };
}
