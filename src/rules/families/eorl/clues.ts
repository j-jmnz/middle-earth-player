// Rules: rr.objective-cards, rr.attachment-cards, rr.first-player (data/rules/entries.json); ledger lines 301018:A:1 to 301025:B:2 (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Mechanics).
// The Clue objectives of The Aldburg Plot: the eight double-sided cards 301018 to 301025, which show their Suspicious side (A) until a Forced effect flips them over to their Clue side (B, an objective with the trait Clue). A Clue is attached to a hero and held by that hero's
// controller; "Clue objectives controlled by the players" counts those attached to heroes. Every read here stops at its first check in a game that deals none of the cards (the table flag `claimsClues`, a constant of the three quest cards).
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";

export const CLUE_CODES: ReadonlySet<string> = new Set(["301018", "301019", "301020", "301021", "301022", "301023", "301024", "301025"]);

/** Whether the card is a Clue: one of the eight double-sided cards turned to its side B. */
export const isClue = (state: ScenarioState, id: string): boolean => {
  const card = state.cards[id];
  return card != null && card.face === "B" && CLUE_CODES.has(card.code);
};

/** The Clues attached to the hero, in play. */
export function cluesOn(state: ScenarioState, heroId: string): string[] {
  return Object.values(state.cards).filter((card) => card.host === heroId && card.zone === "attached" && isClue(state, card.id)).map((card) => card.id);
}

/** The heroes of the seats still in the game, the first player's seat first (every player's: a Clue goes to any hero). */
export function clueHeroes(state: ScenarioState): string[] {
  const heroes: string[] = [];
  for (const seat of state.seats) if (!seat.eliminated) heroes.push(...seat.heroes.filter((id) => state.cards[id]?.zone === "heroes"));
  return heroes;
}

/** The heroes holding the fewest Clues among those the list names (all of them by default); none with no hero. */
export function fewestClues(state: ScenarioState, heroes: readonly string[] = clueHeroes(state)): string[] {
  const counts = heroes.map((id) => [id, cluesOn(state, id).length] as const);
  const least = Math.min(...counts.map(([, count]) => count));
  return counts.filter(([, count]) => count === least).map(([id]) => id);
}

/** The Clue objectives the players control: those attached to a hero in play. */
export function clueCount(state: ScenarioState): number {
  return clueHeroes(state).reduce((total, id) => total + cluesOn(state, id).length, 0);
}

/** A game that deals Clues: the table holds the flag (the quest cards' constant). */
export const holdsClues = (state: ScenarioState, _ctx?: ReduceContext): boolean => flagged(state, "table", "claimsClues");

/** The card type a Clue has: an objective, whatever its side A prints (the core's `cardTypeOf` asks); null for any other card. */
export const clueType = (instance: { code?: string; face?: string }): "objective" | null => (instance.face === "B" && instance.code != null && (CLUE_CODES.has(instance.code) || MUSTERING_CODES.has(instance.code)) ? "objective" : null);

/** The three Mustering side quests of Mustering of the Rohirrim: each shows an objective on its side B once defeated (families/eorl/massing/mustering.ts). */
export const MUSTERING_CODES: ReadonlySet<string> = new Set(["305165", "305166", "305167"]);
