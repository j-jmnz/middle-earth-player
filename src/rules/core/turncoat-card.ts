// Rules: alep.turncoat, alep.turncoat-characters, alep.turncoat-enemies (data/rules/entries.json).
// An enemy that holds turncoat keeps its card with the code `<code>~turncoat`: it loses the enemy type and gains the ally type with Willpower equal to its printed Threat, with its Attack, Defense, hit points and Traits, and no game text.
// It is an objective ally (isAllyLike) and a card of the encounter deck for its owner (fromEncounterDeck), so it is discarded to the encounter discard pile. A Ship enemy is a Ship objective while it holds turncoat (alep.faq-turncoat-ships). The fellsummer family turns the card back into the enemy when it loses turncoat or leaves play
// (families/fellsummer/turncoat.ts). printed.ts reads the code (printedOf, fallenBase).
import { definePrinted, type PrintedCard } from "./printed.ts";

export const TURNCOAT_SUFFIX = "~turncoat";
const TURNED = new WeakMap<PrintedCard, PrintedCard>();

export function turncoatCode(code: string): string {
  return code + TURNCOAT_SUFFIX;
}
export function isTurncoatCode(code: string): boolean {
  return code.endsWith(TURNCOAT_SUFFIX);
}

/** The ally the enemy with this code's base is while it holds turncoat; a base the card table lacks is a missing printed card. */
export function turncoatOf(cards: ReadonlyMap<string, PrintedCard>, code: string): PrintedCard {
  const enemy = cards.get(code.slice(0, -TURNCOAT_SUFFIX.length));
  if (!enemy) throw new Error(`Missing printed card ${code}`);
  let made = TURNED.get(enemy);
  if (!made) {
    made = definePrinted({ code: turncoatCode(enemy.code), name: enemy.name, type: "objective", ...(enemy.ship === "enemy" ? { ship: "objective" as const } : {}), traits: enemy.traits, willpower: enemy.threat ?? 0, attack: enemy.attack, defense: enemy.defense, health: enemy.health, isUnique: false, encounterSet: enemy.encounterSet });
    TURNED.set(enemy, made);
  }
  return made;
}
