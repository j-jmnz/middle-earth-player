// Rules: alep.the-mirror-of-galadriel-modular (data/rules/entries.json); ledger lines 505022:B:1 and the B sides of 505021 to 505042. A Wave or Villain objective is dealt out of play and flips to its side B when it is revealed: a Commander enemy
// or a Title treachery. The side B's facts (name, type, traits, stats) are the card's `back` in data/cards and the catalog's `back_face` column (src/catalog/schema.ts).
// The card is that type for the whole game: the objective's front matters only to its Setup, which resolves while the card lies out of play. An objective hero (Gandalf) prints as the hero until he flips, then as the enemy under the derived code.
import type { PrintedSource } from "../../../core/printed.ts";

/** The code suffix of the Villain side of Gandalf (506087): the card a hero-side Gandalf becomes when he is flipped (core/derived-card.ts, VILLAIN_SUFFIX). */
export const VILLAIN_SUFFIX = "~villain";

function enemyOrTreachery(card: PrintedSource, back: NonNullable<PrintedSource["back"]>, code: string): PrintedSource {
  const { back: _back, ...rest } = card;
  const named = { ...rest, code, name: back.name ?? card.name, traits: [...(back.traits ?? [])], isUnique: back.isUnique === true, typeName: back.typeName };
  if (back.typeName === "Treachery") return { ...named, type: "treachery" };
  return {
    ...named,
    type: "enemy",
    sphere: null,
    cost: null,
    threat: back.threat ?? null,
    willpower: null,
    attack: back.attack ?? null,
    defense: back.defense ?? null,
    health: null,
    engagementCost: back.engagementCost ?? null,
    keywords: { ...card.keywords, ...(back.statsX === true ? { statsX: true } : {}) },
  };
}

function hasFaceB(card: PrintedSource): card is PrintedSource & { back: NonNullable<PrintedSource["back"]> } {
  const back = card.back;
  return card.type === "objective" && !!back?.name && (back.typeName === "Enemy" || back.typeName === "Treachery");
}

/** The card an objective prints as: the enemy or treachery its side B is (an enemy with X hit points), or the card itself when its side B is of no such type, or when its front is a hero (mirrorVillain). */
export function mirrorFace(card: PrintedSource): PrintedSource {
  if (!hasFaceB(card) || card.typeName === "Objective Hero") return card;
  return enemyOrTreachery(card, card.back, card.code);
}

/** The Villain side of an objective hero (Gandalf, 506087): the enemy his side B prints, under the code `<code>~villain`; null for any other card. The hero side prints as itself until the card flips (FlipGandalf). */
export function mirrorVillain(card: PrintedSource): PrintedSource | null {
  return hasFaceB(card) && card.typeName === "Objective Hero" && card.back.typeName === "Enemy" ? enemyOrTreachery(card, card.back, card.code + VILLAIN_SUFFIX) : null;
}

/** The Wave N of a card that prints a Wave trait (the Wave objectives, whatever the side B they show), or null. */
export function waveOf(traits: readonly string[]): "Wave 1" | "Wave 2" | null {
  return traits.includes("Wave 1") ? "Wave 1" : traits.includes("Wave 2") ? "Wave 2" : null;
}
