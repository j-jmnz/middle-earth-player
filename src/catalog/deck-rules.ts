// Rules: rr.deckbuilding (data/rules/entries.json). A contract prints deckbuilding rules on its side A; the effect records carry
// them as `DeckRule` instructions (src/catalog/families/sidequests.ts) and deckSaveRefusal (deck-save.ts) applies them.
import type { Effect } from "./boundary.ts";
import type { DeckRule } from "./families/sidequests.ts";

export type { DeckRule };

// The deckbuilding rules of these cards (a deck's contract): the `DeckRule` instructions of their constant records.
export function deckRulesOf(effects: readonly Effect[], codes: Iterable<string>): DeckRule[] {
  const wanted = new Set(codes);
  const rules: DeckRule[] = [];
  for (const effect of effects) {
    if (effect.timing !== "constant" || !wanted.has(effect.cardCode)) continue;
    for (const instruction of effect.instructions) if (instruction.verb === "DeckRule") rules.push(instruction.rule);
  }
  return rules;
}

// The hero limit each contract sets, by card code, built once for an effect list (the list is never changed after it is built).
const HERO_LIMITS = new WeakMap<readonly Effect[], ReadonlyMap<string, number>>();

function heroLimitsOf(effects: readonly Effect[]): ReadonlyMap<string, number> {
  const known = HERO_LIMITS.get(effects);
  if (known) return known;
  const limits = new Map<string, number>();
  for (const effect of effects) {
    if (effect.timing !== "constant") continue;
    for (const instruction of effect.instructions) if (instruction.verb === "DeckRule" && instruction.rule.kind === "heroes" && !limits.has(effect.cardCode)) limits.set(effect.cardCode, instruction.rule.max);
  }
  HERO_LIMITS.set(effects, limits);
  return limits;
}

// The deck size each contract sets, by card code, built once for an effect list like the hero limits.
const DECK_SIZES = new WeakMap<readonly Effect[], ReadonlyMap<string, number>>();

/** The deck size the contract among these cards sets (exactly 50, at least 100), or null when none does: it wins over any other minimum (deck-save.ts). */
export function deckSizeOfCodes(effects: readonly Effect[], codes: Iterable<string>): number | null {
  let sizes = DECK_SIZES.get(effects);
  if (!sizes) {
    const built = new Map<string, number>();
    for (const effect of effects) {
      if (effect.timing !== "constant") continue;
      for (const instruction of effect.instructions) {
        if (instruction.verb !== "DeckRule" || instruction.rule.kind !== "size" || built.has(effect.cardCode)) continue;
        const size = instruction.rule.exactly ?? instruction.rule.min;
        if (size != null) built.set(effect.cardCode, size);
      }
    }
    sizes = built;
    DECK_SIZES.set(effects, sizes);
  }
  if (sizes.size === 0) return null;
  // Of several contracts' sizes the highest holds (a deck whose contracts ask for sizes that contrast is refused, contrastingRules).
  let found: number | null = null;
  for (const code of codes) {
    const size = sizes.get(code);
    if (size != null && (found == null || size > found)) found = size;
  }
  return found;
}

/** How many starting heroes a deck holding these cards may have: `heroLimit` of its contracts' rules (the lowest, when several contracts set one), read from an index so a list screen can ask for every card. */
export function heroLimitOfCodes(effects: readonly Effect[], codes: Iterable<string>): number {
  const limits = heroLimitsOf(effects);
  if (limits.size === 0) return 3;
  let least: number | null = null;
  for (const code of codes) {
    const limit = limits.get(code);
    if (limit != null && (least == null || limit < least)) least = limit;
  }
  return least ?? 3;
}

// How many starting heroes the rules allow: three, unless a contract says otherwise ("You cannot choose more than 1 starting
// hero", "you may choose 4 heroes instead of 3"). With several contracts the lowest limit holds: each contract's rule must be met.
export function heroLimit(rules: readonly DeckRule[]): number {
  let least: number | null = null;
  for (const rule of rules) if (rule.kind === "heroes" && (least == null || rule.max < least)) least = rule.max;
  return least ?? 3;
}

/** How many contracts a deck may hold: one, or what a contract in it says ("you can choose 2 additional contracts", Beyond the Original Bargain: three). */
export function contractLimit(rules: readonly DeckRule[]): number {
  let most = 1;
  for (const rule of rules) if (rule.kind === "contracts" && rule.max > most) most = rule.max;
  return most;
}

/**
 * The first pair of rules that no deck can meet together, in words, or null: two exact sizes that differ, an exact size below another contract's least size, or two cards-per-sphere counts that differ
 * (alep.faq-503069: contracts "with contrasting deckbuilding restrictions" cannot be combined, as Bond of Friendship and A Perilous Voyage cannot).
 */
export function contrastingRules(rules: readonly DeckRule[]): string | null {
  const sizes = rules.flatMap((rule) => (rule.kind === "size" ? [rule] : []));
  const exact = sizes.flatMap((rule) => (rule.exactly != null ? [rule.exactly] : []));
  const least = Math.max(0, ...sizes.flatMap((rule) => (rule.min != null ? [rule.min] : [])));
  if (new Set(exact).size > 1) return "Two contracts ask for different deck sizes.";
  if (exact.length > 0 && Math.min(...exact) < least) return `A contract asks for exactly ${Math.min(...exact)} cards and another for at least ${least}.`;
  const counts = new Set(rules.flatMap((rule) => (rule.kind === "perSphere" ? [rule.count] : [])));
  if (counts.size > 1) return "Two contracts ask for different numbers of cards per sphere.";
  return null;
}

/** The cards whose record says that no other player's deck may hold a copy (`onePlayer`): the codes a loadout check counts across its seats' decks. */
export function onePlayerCodes(effects: readonly Effect[]): ReadonlySet<string> {
  const found = new Set<string>();
  for (const effect of effects) {
    if (effect.timing !== "constant") continue;
    for (const instruction of effect.instructions) if (instruction.verb === "DeckRule" && instruction.rule.kind === "onePlayer") found.add(effect.cardCode);
  }
  return found;
}
