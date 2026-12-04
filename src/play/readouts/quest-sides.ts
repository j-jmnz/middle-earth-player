// Rules: rr.quest-cards-quest-deck, rr.reveal, rr.quest-advancement (data/rules/entries.json).
//
// The two sides of the stage on the quest advance screen (issue #402; docs/design-system-table.md, Quest advance): a stage whose side A has
// printed lines (its When Revealed, its Setup) opens on side A, so the player reads what resolved as the stage was revealed, and turns to the
// side B it is played on. Under the stage's name the screen lists what that reveal did that no card shows: the table flags the stage set
// (a skipped phase, an engagement cost of 0) and the cards that left the game. Pure, so a test reads it; the view is quest-advance-view.tsx.
import type { CardFace, Modifier, ScenarioState } from "../../rules/core/state.ts";

import { flagWords } from "../words/table-flags.ts";

/** What a stage's reveal did that the table does not show on a card: the table flags it set, in words, and the ids of the cards that left the game. */
export type Revealed = { flags: readonly string[]; removed: readonly string[] };

/** A side of a quest card. */
export type Side = "A" | "B";

/** Whether the screen offers side A: the stage is shown on its B side and side A has printed lines. */
export function hasSideA(face: CardFace, sideAText: string | null): boolean {
  return face === "B" && sideAText != null;
}

/** The side the screen opens on: A when it offers side A and motion is on; under reduced motion B, with the side switch to read A. */
export function openingSide(offersA: boolean, motionScale: number): Side {
  return offersA && motionScale > 0 ? "A" : "B";
}

/**
 * What the intent that advanced to `stageId` did as the stage was revealed, read from its two states: each table flag the stage set
 * (`sourceId` the stage, no constant; a flag with no words is left out, table-flags.ts) and each card that went out of the game. A card removed in that intent
 * is listed whatever removed it: the engine keeps no cause on the move, and the reveal is what the intent resolved last. Null when it did neither.
 */
export function revealedBy(before: ScenarioState, after: ScenarioState, stageId: string): Revealed | null {
  // A flag the reveal set: on the table, from the stage, not there before, and not a constant of the stage's side B (`origin`, which syncConstants rebuilds).
  const key = (modifier: Modifier) => `${modifier.stat}|${modifier.until}|${modifier.amount}`;
  const had = new Set(before.modifiers.filter((modifier) => modifier.sourceId === stageId).map(key));
  const set = after.modifiers.filter((modifier) => modifier.instanceId === "table" && modifier.sourceId === stageId && modifier.origin == null && !had.has(key(modifier)));
  const flags = set.map(flagWords).filter((words) => words != null);
  const removed = Object.values(after.cards).flatMap((card) => (card.zone === "removed" && before.cards[card.id]?.zone !== "removed" ? [card.id] : []));
  return flags.length > 0 || removed.length > 0 ? { flags: [...new Set(flags)], removed } : null;
}

/** The lines the screen lists under "When revealed": the flags, then one line for the cards removed ("Removes Frodo Baggins and The One Ring from the game"). */
export function revealLines(revealed: Revealed, nameOf: (cardId: string) => string): string[] {
  const names = revealed.removed.map(nameOf);
  const removed = names.length === 0 ? [] : [`Removes ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`} from the game`];
  return [...revealed.flags, ...removed];
}
