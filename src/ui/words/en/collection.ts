// The Collection's words in English (docs/design-system.md, Collection): the screen's heading and intro, the tallies under each cycle and pack, the
// fan-made side and the strips on a card outside the collection. Cycle, pack and publisher names stay as the data gives them.
// The Italian entry is in it/collection.ts.
import type { Word } from "../types.ts";

export const collection = {
  coTitle: "Collection",
  coIntro: "Turn on what you own, and the card pool and deck builder show only those cards.",
  coIntroFan: "Turn on the fan-made sets you play to add them to the deck builder and picture downloads.",
  coAll: "All",
  coNone: "None",
  // The number's separators follow the table's language.
  coLocale: "en-US",
  coCards: (formatted: string, count: number) => `${formatted} ${count === 1 ? "card" : "cards"}`,
  coSomePacks: (owned: number, total: number) => `${owned} of ${total} packs`,
  coPacksDetail: (count: number, detail: string) => `${count} packs, ${detail}`,
  coPacks: (count: number) => `${count} packs`,
  coEverythingOwned: (cards: string) => `Everything owned · ${cards}`,
  coOfCards: (owned: string, cards: string) => `${owned} of ${cards}`,
  coMoreTitles: (count: number) => `${count} more`,
  coNotOwnedNote: (count: number, list: string) => `${count === 1 ? "1 card is not" : `${count} cards are not`} in your collection: ${list}.`,
  coSetOff: "Set off",
  coNotOwned: "Not owned",
  coPlayerCardsOf: (box: string) => `Player cards of ${box}`,
  coPlayerCards: "Player cards",
  coVersion: (version: string) => `Version ${version}`,
  coNoneOn: "No fan-made set is on",
  coTheSetOn: "The fan-made set is on",
  coEverySetOn: "Every fan-made set is on",
  coSetsOn: (on: number, sets: number) => `${on} of ${sets} sets on`,
} satisfies Record<string, Word>;
