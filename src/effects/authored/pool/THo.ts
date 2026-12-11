import type { Effect } from "../../../catalog/boundary.ts";

// Records for the THo (The Hobbit, ALeP) player cards whose lines no template reads (data/cards/THo.json). An id here that a template also
// produces replaces the generated record; list it in REPLACES. The text is the printed ledger's (data/printed/player-cards.json).
export const RECORDS: readonly Effect[] = [
  // 503069 Beyond the Original Bargain. A:1: with this card in the deck the deck may hold 3 different contracts (a deckbuilding rule: src/catalog/deck-rules.ts; the rules of every contract apply, and
  // contracts whose rules contrast cannot be combined, alep.faq-503069). A:2: the starting threat is 4 higher (a raise of the starting threat level, as Messenger of the King's Setup).
  {"id":"503069:constant:1","cardCode":"503069","lines":["503069:A:1"],"timing":"constant","instructions":[{"verb":"DeckRule","rule":{"kind":"contracts","max":3}}]},
  {"id":"503069:setup:1","cardCode":"503069","lines":["503069:A:2"],"timing":"setup","instructions":[{"verb":"RaiseThreat","amount":4,"starting":true}]},
];

export const REPLACES: readonly string[] = [];
