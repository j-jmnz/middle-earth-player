// Rules: alep.the-mirror-of-galadriel-modular (data/rules/entries.json); ledger lines 505022:B:1 and the B sides of 505021 to 505042. A Wave or Villain objective is dealt out of play and flips to its side B when it is revealed: a Commander enemy
// or a Title treachery. The side B's facts (name, type, traits, stats) are the card's `back` in data/cards and the catalog's `back_face` column (src/catalog/schema.ts).
// The card is that type for the whole game: the objective's front matters only to its Setup, which resolves while the card lies out of play.
import type { PrintedSource } from "../../../core/printed.ts";

/** The card an objective prints as: the enemy or treachery its side B is (an enemy with X hit points), or the card itself when its side B is of no such type. */
export function mirrorFace(card: PrintedSource): PrintedSource {
  const back = card.back;
  if (card.type !== "objective" || !back?.name || (back.typeName !== "Enemy" && back.typeName !== "Treachery")) return card;
  const { back: _back, ...rest } = card;
  const named = { ...rest, name: back.name, traits: [...(back.traits ?? [])], isUnique: back.isUnique === true, typeName: back.typeName };
  if (back.typeName === "Treachery") return { ...named, type: "treachery" };
  return {
    ...named,
    type: "enemy",
    threat: back.threat ?? null,
    attack: back.attack ?? null,
    defense: back.defense ?? null,
    health: null,
    engagementCost: back.engagementCost ?? null,
    keywords: { ...card.keywords, ...(back.statsX === true ? { statsX: true } : {}) },
  };
}

/** The Wave N of a card that prints a Wave trait (the Wave objectives, whatever the side B they show), or null. */
export function waveOf(traits: readonly string[]): "Wave 1" | "Wave 2" | null {
  return traits.includes("Wave 1") ? "Wave 1" : traits.includes("Wave 2") ? "Wave 2" : null;
}
