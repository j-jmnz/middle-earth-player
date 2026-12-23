// Rules: rr.printed (data/rules/entries.json). A two-sided encounter card whose side B is another card (another type, name, traits or stats): the Fell Summer cards. Turned to side B the instance takes the code `<code>~back`
// (derived-card.ts), and `printedOf` answers with side B's facts, so every reader of types, traits, stats and keywords sees the side that is up. The records stay under the card's own code and are filtered by the face (dreamchaser/faces.ts),
// so a flip sets both: `updateCard(state, id, { code: sideBCode(code), face: "B" })`. Only the codes listed here have such a card; a Fell Summer scenario that flips another adds it.
import { SIDE_B_SUFFIX } from "../../../catalog/effect-index.ts";
import type { PrintedSource } from "../../core/printed.ts";

const SIDE_B_CARDS: ReadonlySet<string> = new Set(["308020", "308022", "309060", "310086"]);

/** The code of the card's side B. */
export function sideBCode(code: string): string {
  return code.endsWith(SIDE_B_SUFFIX) ? code : code + SIDE_B_SUFFIX;
}

/** Whether the card's side B is a card of its own: a flip sets `sideBCode` with the face. */
export function hasSideB(code: string): boolean {
  return SIDE_B_CARDS.has(code);
}

/** Side B as a card of its own, from the data record's `back`, or null for a card with none here. */
export function sideBSource(source: PrintedSource): PrintedSource | null {
  const back = source.back;
  if (!SIDE_B_CARDS.has(source.code) || !back?.typeName) return null;
  const type = back.typeName === "Enemy" ? "enemy" : back.typeName === "Objective Ally" ? "objective" : null;
  if (!type) return null;
  return {
    ...source,
    code: sideBCode(source.code),
    name: back.name ?? source.name,
    type,
    typeName: back.typeName,
    traits: back.traits ?? [],
    isUnique: back.isUnique ?? source.isUnique,
    threat: back.threat ?? source.threat,
    willpower: back.willpower ?? null,
    attack: back.attack ?? null,
    defense: back.defense ?? null,
    health: back.health ?? null,
    questPoints: back.questPoints ?? null,
    victory: back.victory ?? null,
    engagementCost: back.engagementCost ?? null,
    // Side B's own keywords: what side A prints stays with side A (Girdley Island's immunity is not Orc-eyes').
    keywords: { ...back.keywords },
    text: back.text ?? null,
    upgraded: null,
    back: null,
  };
}
