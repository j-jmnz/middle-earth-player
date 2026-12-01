// The deck store on the web and the desktop (store.ts is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only, and it imports the phone's by its
// own name). Everything is the phone's. In the web app's build a saved deck queues its heroes' and cards' pictures, and a deleted deck's group goes
// (docs/plans/pwa-iphone-ipad.md, Pictures without a search).
import { webAppBuild } from "../nav/webapp";
import { forgetDeck, requestDeck } from "../images/web/controller";
import { deleteDeck as phoneDeleteDeck, writeDeck as phoneWriteDeck, type DeckWrite } from "./store.ts";

export { deckFaces, duplicateDeck, isStarterDeck, listDecks, newDeckId, notAppliedIn, readDeck, resetStarterDeck, writeDeckOrder } from "./store.ts";
export type { DeckWrite, SavedDeck } from "./store.ts";

type Db<TRun> = Parameters<typeof phoneDeleteDeck<TRun>>[0];

export function writeDeck<TRun>(user: Db<TRun>, deck: DeckWrite, now: number = Date.now()): string {
  const id = phoneWriteDeck(user, deck, now);
  if (webAppBuild()) requestDeck(id, [...deck.heroes, ...deck.cards.map((card) => card.code), ...(deck.side ?? []).map((card) => card.code)]);
  return id;
}

export function deleteDeck<TRun>(user: Db<TRun>, id: string): void {
  phoneDeleteDeck(user, id);
  if (webAppBuild()) forgetDeck(id);
}
