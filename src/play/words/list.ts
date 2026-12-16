// The line under a card's name in a card list (docs/design-system-table.md, Reading panels): its type and its sphere, "Event · Tactics", from its
// printing. A side quest reads "Side quest"; an encounter card has no sphere ("Enemy"). Also the small word helpers the words files share: a capital,
// plurals, a pick filter's card words and how long a lasting effect lasts (the card preview's, a revealed card's line, an instruction's and a prompt's). Pure.
import type { ModifierUntil, PickSpec } from "../../catalog/boundary.ts";
import type { PrintedCard } from "../../rules/core/printed.ts";

/** The text with its first letter capitalized. */
export const capital = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** A digit-wide space: a count under 10 padded with it keeps the width of one over it. */
export const FIGURE_SPACE = "\u2007";

/** "1 stage", "3 stages"; `many` when the plural is not the word with an s ("1 ally", "2 allies"). */
export const plural = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`;

// A card kind of a pick filter in the plural: "allies", "heroes", "locations".
const IRREGULAR_KINDS: Readonly<Record<string, string>> = { hero: "heroes", ally: "allies", enemy: "enemies", treachery: "treacheries" };
export const kindsOf = (kind: string): string => IRREGULAR_KINDS[kind] ?? `${kind}s`;

/** "Event · Tactics", or null when the printing is not known. */
export function kindWords(printed: Pick<PrintedCard, "type" | "sphere"> | undefined): string | null {
  if (!printed) return null;
  const type = printed.type === "player-side-quest" ? "Side quest" : capital(printed.type.replace(/-/g, " "));
  return printed.sphere ? `${type} · ${capital(printed.sphere)}` : type;
}

/** The victory list's line: the type, then the Victory points the card scores, "Enemy · 4 VP". */
export function victoryWords(kind: string | null, points: number): string {
  return kind ? `${kind} · ${points} VP` : `${points} VP`;
}

/** What a screen reader hears of that line: "Enemy, 4 victory points" (it would spell "VP" out). */
export function victorySaid(kind: string | null, points: number): string {
  const said = `${points} victory ${points === 1 ? "point" : "points"}`;
  return kind ? `${kind}, ${said}` : said;
}

// Where a card that adds to the staging threat stands, when that is not the staging area itself.
const FROM_WORDS = { staging: null, engaged: "Engaged", active: "Active location", elsewhere: "In another area" } as const;

// Where the card stands: a card in another player's staging area names the player ("In Player 2's staging area"), else it is "In another area".
function whereWords(from: keyof typeof FROM_WORDS, area?: number): string | null {
  return from === "elsewhere" && area != null ? `In Player ${area + 1}'s staging area` : FROM_WORDS[from];
}

/** The staging threat list's line: the type, where the card stands when not in staging, then the Threat it adds, "Enemy · 3 Threat". `area` is the seat whose staging area holds a card that stands in another. */
export function threatSourceWords(kind: string | null, threat: number, from: keyof typeof FROM_WORDS, area?: number): string {
  return [kind, whereWords(from, area), `${threat} Threat`].filter(Boolean).join(" · ");
}

/** What a screen reader hears of that line: "Enemy, engaged, 3 threat". */
export function threatSourceSaid(kind: string | null, threat: number, from: keyof typeof FROM_WORDS, area?: number): string {
  return [kind, whereWords(from, area)?.toLowerCase(), `${threat} threat`].filter(Boolean).join(", ");
}

/** The Set aside list (docs/design-system-table.md, Reading panels): its title, the menu row's words, and the lines that are not a card. */
export const SET_ASIDE_TITLE = "Set aside";

/** The menu row: "Set aside (5)". */
export function setAsideLabel(count: number): string {
  return `${SET_ASIDE_TITLE} (${count})`;
}

/** What a screen reader hears of the menu row: "Set aside cards, 5". */
export function setAsideSaid(count: number): string {
  return `Set aside cards, ${count}`;
}

/** The cards the scenario hides: "1 card is facedown", "2 cards are facedown". Shown and heard the same; it names nothing. */
export function facedownWords(count: number): string {
  return count === 1 ? "1 card is facedown" : `${count} cards are facedown`;
}

/** The count over the list's title, with where the cards are (rr.in-play-and-out-of-play: cards set aside are out of play): "21 cards · out of play". */
export function setAsideHead(count: number): string {
  return `${plural(count, "card")} · out of play`;
}

/** A row that stands for several copies of one card: "Deep Deep Dark ×4"; the name alone for one. */
export function copiesLabel(name: string, count: number): string {
  return count > 1 ? `${name} ×${count}` : name;
}

/** What a screen reader hears of that name: "Deep Deep Dark, 4 copies". */
export function copiesSaid(name: string, count: number): string {
  return count > 1 ? `${name}, ${count} copies` : name;
}

/** The damage a set-aside card keeps (19024:A:1), short enough for a row at any text size; its preview says the whole rule. Null for none. */
export function keptWords(damage: number): string | null {
  return damage > 0 ? `Keeps ${damage} damage` : null;
}

/** A set-aside card's line: its type, then the damage it keeps ("Enemy · Keeps 15 damage"). */
export function setAsideWords(kind: string | null, kept: string | null): string | null {
  return [kind, kept].filter(Boolean).join(" · ") || null;
}

/** "A", "A and B", "A, B and C": the one way the table's words join a list of names. */
export const listAnd = (parts: readonly string[]): string => (parts.length <= 1 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`);

// The words of a pick filter's cards, shared by the pick and stat sentences (instruction.ts) and the deck family's (deck.ts): the Traits, "unique",
// "non-<Trait>" and the printed cost a filter names, so two branches that pick from different cards read apart.
/** A filter's card words without an article: "non-unique card with printed cost 2 or less", "questing Noldor character", "Spell card". `kind` is the noun. */
export function filterNoun(pick: PickSpec, kind: string): string {
  const traits = pick.traits ?? (pick.trait ? [pick.trait] : []);
  const words = [
    // "A questing character" (41025:A:2): the pick is of the characters committed to the quest.
    pick.committed === true ? "questing" : "",
    pick.unique === true ? "unique" : pick.nonUnique === true ? "non-unique" : "",
    ...(pick.notTraits ?? []).map((trait) => `non-${trait}`),
    traits.join(" or "),
    kind,
  ].filter((part) => part !== "");
  // "A card with printed cost 2 or less (3 or less if it is unique)" (300020:A:2): the cost a branch allows.
  const cost = typeof pick.maxCost === "number" ? ` with printed cost ${pick.maxCost} or less` : "";
  return `${words.join(" ")}${cost}`;
}

/** "a" or "an" before a noun: "an ally", "a unique card" ("unique" starts with a vowel letter but a consonant sound). */
export function article(noun: string): string {
  if (/^unique\b/i.test(noun)) return `a ${noun}`;
  return /^[aeiou]/i.test(noun) ? `an ${noun}` : `a ${noun}`;
}

/** A printed card type as a noun in a sentence: "side quest" for a player side quest, else the type ("ally", "attachment"). */
export function cardTypeNoun(cardType: string): string {
  return cardType === "player-side-quest" ? "side quest" : cardType;
}

/** How long a lasting effect lasts, in the preview's words. */
export const UNTIL: Readonly<Record<ModifierUntil, string>> = {
  endOfPhase: "until the end of the phase",
  endOfRound: "until the end of the round",
  endOfCombat: "until the end of the combat phase",
  endOfQuestPhase: "until the end of the quest phase",
  endOfAttack: "until the end of the attack",
  whileSourceInPlay: "while it is in play",
  whileSourceActive: "while it is the active location",
  whileSourceInVictory: "while it is in the victory display",
  endOfGame: "for the rest of the game",
};

/** " until the end of the phase" or " until the end of the round" after an instruction's words; nothing for any other length, which those words leave unsaid. */
export function untilTail(until: ModifierUntil | undefined): string {
  return until === "endOfPhase" || until === "endOfRound" ? ` ${UNTIL[until]}` : "";
}
