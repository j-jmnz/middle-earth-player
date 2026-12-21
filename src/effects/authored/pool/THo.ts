import type { Effect } from "../../../catalog/boundary.ts";

// Records for the THo (The Hobbit, ALeP) player cards whose lines no template reads (data/cards/THo.json). An id here that a template also
// produces replaces the generated record; list it in REPLACES. The text is the printed ledger's (data/printed/player-cards.json).
export const RECORDS: readonly Effect[] = [
  // 503069 Beyond the Original Bargain. A:1: with this card in the deck the deck may hold 3 different contracts (a deckbuilding rule: src/catalog/deck-rules.ts; the rules of every contract apply, and
  // contracts whose rules contrast cannot be combined, alep.faq-503069). A:2: the starting threat is 4 higher (a raise of the starting threat level, as Messenger of the King's Setup).
  {"id":"503069:constant:1","cardCode":"503069","lines":["503069:A:1"],"timing":"constant","instructions":[{"verb":"DeckRule","rule":{"kind":"contracts","max":3}}]},
  {"id":"503069:setup:1","cardCode":"503069","lines":["503069:A:2"],"timing":"setup","instructions":[{"verb":"RaiseThreat","amount":4,"starting":true}]},
  // 503070 Thorin's Company. A:1 is checked at the briefing (src/campaign/briefing.ts: a scenario that deals a Baggins hero). A:2 Setup: of the top 13 cards of the deck, 2 allies of total printed cost 6 or less are put into play and the deck is shuffled.
  {"id":"503070:constant:1","cardCode":"503070","lines":["503070:A:1"],"timing":"constant","instructions":[]},
  {"id":"503070:setup:1","cardCode":"503070","lines":["503070:A:2"],"timing":"setup","instructions":[{"verb":"Each","pick":{"type":"card","control":"you","from":"deck","top":13,"cardType":"ally"},"upTo":2,"totalCost":6,"instructions":[{"verb":"PutIntoPlay","card":"picked"}]},{"verb":"ShuffleDeck"}]},
  // 503071 Master Burglar. A:1 the attached hero gets +2 Willpower and -1 threat cost (the starting threat adds threat costs up: rr.setup). A:2 is no game effect: the player states the win it needs and the briefing chooses the hero
  // (src/campaign/briefing.ts, loadoutOf), so the Setup deals the card from the collection onto it before Messenger of the King resolves (alep.faq-503071, alep.faq-the-hobbit-master-burglar-setup).
  {"id":"503071:constant:1","cardCode":"503071","lines":["503071:A:1"],"timing":"constant","instructions":[{"verb":"ModifyStat","stat":"willpower","amount":2,"until":"whileSourceInPlay","target":"host"},{"verb":"ThreatCost","less":1,"holders":{"type":"hero","control":"any","isHost":true}}]},
  {"id":"503071:constant:2","cardCode":"503071","lines":["503071:A:2"],"timing":"constant","instructions":[]},
];

export const REPLACES: readonly string[] = [];
