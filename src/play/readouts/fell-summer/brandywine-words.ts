// Rules: rr.restricted, rr.player-elimination, alep.river-deck (data/rules/entries.json); ledger lines 310085:A:1 to A:3, 310086:A:2, 310086:B:2, 310108:B:1 to B:3, 310109:B:2, 310110:B:1 to B:3 (docs/scenarios/fell-summer/the-brandywine-pursuit.md, Table).
// What the table says of The Brandywine Pursuit's pieces: each player's Raft, Drogo, the victory display the River stages need, and Sarn Ford. The engine decided every number.

const plural = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`;

/** The mark on a seat's threat dial: the cards the Raft counts against its tokens. */
export const raftLabel = (seat: number | null, load: number, tokens: number): string => `${seat == null ? "" : `P${seat + 1} \u00b7 `}Raft ${load}/${tokens}`;

/** The dial's caption: the seat and the count two-handed; solo the word too while it fits. */
export function raftShort(seat: number | null, load: number, tokens: number): string {
  if (seat != null) return `P${seat + 1} ${load}/${tokens}`;
  return load < 10 && tokens < 10 ? `Raft ${load}/${tokens}` : `${load}/${tokens}`;
}

/** The rule and the numbers: `loss` is what the Forced effects in play now remove at the end of this round. */
export function raftNote(owner: string, load: number, tokens: number, loss: number, explored: boolean): string {
  const counted = `${owner} Raft holds ${plural(tokens, "token")} and carries ${plural(load, "card")}: characters, Item cards and Mount cards, no more than the tokens.`;
  const why = explored ? "An active location was explored this round. " : "";
  return `${counted} ${why}At the end of this round it loses ${plural(loss, "token")}. A card over the limit is discarded at once.`;
}

/** The warning on the dial, or null. */
export function raftWarning(load: number, tokens: number, loss: number): { level: "near" | "critical"; words: string } | null {
  const after = Math.max(0, tokens - loss);
  if (after === 0) return { level: "critical", words: "The Raft has no tokens left after this round: every character on it is discarded." };
  if (load > after) return { level: "critical", words: `After this round the Raft holds ${after}: ${plural(load - after, "card")} must be discarded.` };
  if (load >= tokens) return { level: "near", words: "The Raft is full: no character, Item or Mount can enter play." };
  if (after <= 3 || load === after) return { level: "near", words: `After this round the Raft holds ${plural(after, "token")}.` };
  return null;
}

export const drogoBoatingNote = (holder: string): string => `${holder} Drogo Baggins. If he leaves play, the players lose. When a River location is revealed, he can cancel it and then drowns in the staging area.`;

export const drogoDrowningNote = (damage: number, hitPoints: number): string =>
  `Drogo Baggins is drowning: ${damage} of ${hitPoints} damage. He takes 1 at the end of each round. In the refresh phase a player can exhaust a character to take him back.`;

export const DROWNS_NOW = "Drogo drowns at the end of this round and the players lose. Exhaust a character in the refresh phase to take him back.";
export const DROWNS_NO_ROOM = "Drogo drowns at the end of this round and the players lose. No Raft has room to take him back.";
export const DROWNS_NEXT = "He takes 1 damage at the end of this round. Exhaust a character in the refresh phase to take him back.";
export const DROGO_HURT = "1 more damage destroys Drogo, and the players lose.";

/** The armed line of the Pass that ends the round with Drogo about to drown. */
export const DROWNING_ARMED = "Tap again: Drogo drowns and the players lose";

export const riverLimitWords = (need: number): string => `At ${need} locations in the victory display the stage is defeated`;

export function riverNote(count: number, need: number, explored: boolean): string {
  const round = explored ? "An active location was explored this round." : "No active location was explored this round: with none at the end of the quest phase, each player discards 1 encounter card and Brigands join the staging area.";
  return `${count} of ${need} locations in the victory display. Each explored active location brings the next River location. ${round}`;
}

export const NOTHING_EXPLORED = "No active location explored yet: at the end of this phase each player discards 1 encounter card.";

export const fordNote = (enemies: number): string =>
  `${enemies} ${enemies === 1 ? "enemy" : "enemies"} in play: with none, the players win. Resource, planning, quest and travel phases are skipped. A removal of Raft tokens is damage on a hero instead.`;
