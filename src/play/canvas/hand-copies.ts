// Copies of one card in a hand are one choice to the engine (`distinctChoices`, docs/brief.md, The engine plays the game), so a
// pick offers only the first. The table draws every copy, so each copy stands for the offered one: it glows, a tap on it picks
// the offered copy, and the picked mark shows on the copy the player tapped.
import type { ScenarioState } from "../store/store.ts";
import { tappable } from "../choice/table-choice.ts";
import type { Sheet } from "../choice/sheet-types.ts";

/** Each hand copy the moment does not offer, mapped to the offered card of the same hand with its code. */
export function handCopies(game: ScenarioState, offered: ReadonlySet<string>): ReadonlyMap<string, string> {
  const copies = new Map<string, string>();
  for (const seat of game.seats) {
    const firstOf = new Map<string, string>();
    for (const id of seat.hand) {
      const code = game.cards[id]?.code;
      if (code != null && offered.has(id) && !firstOf.has(code)) firstOf.set(code, id);
    }
    if (firstOf.size === 0) continue;
    for (const id of seat.hand) {
      const code = game.cards[id]?.code;
      const stands = code == null ? undefined : firstOf.get(code);
      if (stands != null && !offered.has(id)) copies.set(id, stands);
    }
  }
  return copies;
}

/** The card a tap picks: the offered copy a hand copy stands for, else the card tapped. */
export function offeredFor(copies: ReadonlyMap<string, string>, cardId: string): string {
  return copies.get(cardId) ?? cardId;
}

/** The card a tap on the table answers the open sheet with: the offered copy for a hand copy that stands for it, else the card tapped. */
export function tapTarget(game: ScenarioState, sheet: Sheet, cardId: string): string {
  return offeredFor(handCopies(game, tappable(sheet)), cardId);
}
