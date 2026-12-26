import { useCallback, useMemo } from "react";

import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { nameOfCard, pictureCode } from "../../play/canvas/picture-key";
import { ledgerLine } from "../../play/cards/ledger";
import { notAppliedCodes } from "../../play/cards/not-applied";
import { shownName } from "../../play/cards/shown-name";
import type { SheetNames } from "../../play/choice/sheet-types";
import { revealFacts as factsOfReveal } from "../../play/store/reveal-words";
import type { TableStore } from "../../play/store/store";
import { officialKey } from "../images/official/available";
import { pictureFor, type Held } from "../images/lookup";
import type { OpenedTable } from "./view";

// What the table view asks of a card by its picture key: the name it shows, its sphere, the picture it is drawn from, whether a
// printed line of it is not applied. A Lost Island lying on its Lost Island side (dcce.uncharted) answers as that side only.

// By picture key (src/play/canvas/picture-key.ts): the key's held picture in the chosen language, else its bundled picture, else its downloaded file (images/lookup.ts). `exact`: that picture only, never the other side's: a
// Lost Island's side B never shows the real side behind it (dcce.uncharted), and a card on its B side that has a side B picture to download (a quest stage
// turned to 1B) never shows side A meanwhile; until the file lands the card is drawn on paper. Otherwise a key with neither falls back to side A's English picture: side A's
// Italian picture is never drawn for a side B.
function sourceOf(held: Held): PictureSource | null {
  if (held.bundled) return held.bundled.moduleId;
  return held.cached ? { uri: held.cached.uri } : null;
}

function picture(key: string, exact = false): PictureSource | null {
  const own = sourceOf(pictureFor(key));
  if (own || exact) return own;
  const code = pictureCode(key);
  return sourceOf(pictureFor(code, code !== key));
}

// The lookups made since the image cache last changed (`revision`, images/store.ts). A card shown large (the preview, the advanced stage) is
// described during the render and its description is kept while its inputs are the same, so the picture it shows has to be an input: this
// reads `picture` for a revision and is read again only when the revision moves, which re-describes the card when its file lands.
let looked: { revision: number; sources: Map<string, PictureSource | null> } = { revision: -1, sources: new Map() };
export function pictureAt(key: string, revision: number, exact: boolean): PictureSource | null {
  if (looked.revision !== revision) looked = { revision, sources: new Map() };
  const at = exact ? `${key}!` : key;
  if (!looked.sources.has(at)) looked.sources.set(at, picture(key, exact));
  return looked.sources.get(at) ?? null;
}

export function useCardLookups(session: OpenedTable, store: TableStore) {
  // By picture key: a fallen hero (`<code>~enemy`) keeps the hero's name, and a Lost Island lying on its Lost Island side shows that name, never the location it turns out to be (src/play/cards/shown-name.ts).
  const nameOf = useCallback((key: string) => shownName(key, session.world.cards.get(pictureCode(key))), [session]);
  const sphereOf = useCallback((code: string) => (session.world.cards.get(code) ?? session.world.cards.get(pictureCode(code)))?.sphere ?? null, [session]);
  // A Lost Island lying on its Lost Island side is drawn from its own picture only.
  const lostIsland = useCallback((key: string) => key !== pictureCode(key) && session.world.cards.get(pictureCode(key))?.keywords.uncharted === true, [session]);
  // A card on its B side with a side B picture to download (a quest stage after setup; a side B the build lists, images/official) is drawn from that picture only, never side A's (picture, above).
  const ownSide = useCallback((key: string) => lostIsland(key) || (key !== pictureCode(key) && (session.facts.get(pictureCode(key))?.backImagesrc != null || officialKey(key))), [lostIsland, session]);
  const pictureOf = useCallback((key: string) => picture(key, ownSide(key)), [ownSide]);
  const names: SheetNames = useMemo(
    () => ({
      card: (cardId: string) => nameOfCard(store.getState().game.cards, cardId, nameOf),
      // The real name of a Lost Island whose facedown side a look shows.
      facedown: (cardId: string) => nameOf(store.getState().game.cards[cardId]?.code ?? cardId),
      line: ledgerLine, text: (code: string) => session.facts.get(code)?.text ?? null, pack: (code: string) => session.facts.get(code)?.pack ?? null }),
    [nameOf, store, session],
  );
  // A printed line no effect record reads is not applied: the canvas marks the card, and no control applies the line.
  const inactiveSet = useMemo(() => notAppliedCodes([...session.facts].map(([code, facts]) => [code, facts.text] as const)), [session]);
  // By picture key: a Lost Island lying on its Lost Island side has no line the app leaves out, whatever its other side lacks.
  const inactive = useCallback((key: string) => !lostIsland(key) && inactiveSet.has(pictureCode(key)), [inactiveSet, lostIsland]);
  // What a revealed card's When Revealed says and does, for its line and the panel beside a card that waits (play/store/reveal-words.ts).
  const revealFacts = useCallback((code: string) => factsOfReveal(session.ctx, code, session.facts.get(code)?.text ?? null), [session]);
  return { nameOf, sphereOf, lostIsland, ownSide, pictureOf, names, inactive, revealFacts };
}
