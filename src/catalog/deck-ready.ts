// Rules: rr.deckbuilding (data/rules/entries.json). Whether a deck is ready to play, as the deck screens and the briefing both ask it:
// the Rules Reference's checks with its contract's deckbuilding rules (deck-save.ts, deck-rules.ts), then the loot deck a contract
// takes from the side deck (loot.ts, The Burglar's Turn). A card with the Encounter keyword "do[es] not count toward the player's deck
// minimum of 50 cards" (hrd.encounter-keyword): the setup sets it aside (src/campaign/briefing.ts, loadoutOf).
import type { Effect } from "./boundary.ts";
import { deckRulesOf } from "./deck-rules.ts";
import { DECK_MINIMUM, deckSaveRefusal, type DeckSaveCard, type DeckSaveEntry, type DeckSaveRefusal } from "./deck-save.ts";
import { lootRefusal, lootRuleOf } from "./loot.ts";

/**
 * The first rule the deck breaks, or null when it is ready to play. `side` is the side deck; a loadout stored before side decks has
 * none (undefined), and its loot deck is not asked for, so a game dealt then still opens. `minimum` is the deck's least number of cards
 * where its contract sets none (deck-save.ts).
 */
export function deckReadyRefusal(
  heroes: readonly string[],
  cards: readonly DeckSaveEntry[],
  facts: ReadonlyMap<string, DeckSaveCard>,
  effects: readonly Effect[],
  side: readonly DeckSaveEntry[] | undefined,
  minimum: number = DECK_MINIMUM,
): DeckSaveRefusal | null {
  const codes = cards.map((card) => card.code);
  const encounter = encounterKeywordCodes(effects);
  const counted = cards.filter((card) => !encounter.has(card.code));
  const refusal = deckSaveRefusal(heroes, counted, facts, [], deckRulesOf(effects, codes), minimum);
  if (refusal || side === undefined) return refusal;
  const loot = lootRuleOf(effects, codes);
  return loot ? lootRefusal(loot, side, facts) : null;
}

// The cards that print the Encounter keyword (an `EncounterKeyword` constant), as the engine reads it
// (rules/families/sidequests/encounter.ts). They do not count toward the deck minimum (hrd.encounter-keyword): the ready check
// and the count the deck screens show both leave them out. Built once per effect list.
const encounterCodesByEffects = new WeakMap<readonly Effect[], ReadonlySet<string>>();

export function encounterKeywordCodes(effects: readonly Effect[]): ReadonlySet<string> {
  const known = encounterCodesByEffects.get(effects);
  if (known) return known;
  const codes = new Set<string>();
  for (const effect of effects) {
    if (effect.timing === "constant" && effect.instructions.some((instruction) => instruction.verb === "EncounterKeyword")) codes.add(effect.cardCode);
  }
  encounterCodesByEffects.set(effects, codes);
  return codes;
}
