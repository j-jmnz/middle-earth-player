import type { Effect } from "../../../catalog/boundary.ts";

// Records for the TSoEr (The Siege of Erebor, ALeP) player cards whose lines no template reads (data/cards/TSoEr.json). An id here that a template also
// produces replaces the generated record; list it in REPLACES. The text is the printed ledger's (data/printed/player-cards.json).
export const RECORDS: readonly Effect[] = [
  // 502993 Brand son of Bain (line 1 is Ranged and the Response): after he attacks and destroys an enemy engaged with a player, ready one of that player's characters.
  // The player may be Brand's own (02072 says "another player"); `controlledBy: eventSeat` is the player the enemy was engaged with.
  {"id":"502993:response:1","cardCode":"502993","lines":["502993:A:1"],"timing":"response","trigger":"attackDestroyedEngaged","subject":"self","limit":"oncePerPhase","instructions":[{"verb":"Pick","pick":{"type":"character","control":"any","controlledBy":"eventSeat"}},{"verb":"Ready","target":"picked"}]},
];

export const REPLACES: readonly string[] = [];
