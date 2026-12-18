import type { Words } from "../../ui/words";

export type MarkedSphere = "leadership" | "tactics" | "spirit" | "lore" | "fellowship" | "baggins" | "neutral";

export function markedSphere(sphere: string | null): MarkedSphere | null {
  if (
    sphere === "leadership" ||
    sphere === "tactics" ||
    sphere === "spirit" ||
    sphere === "lore" ||
    sphere === "fellowship" ||
    sphere === "baggins" ||
    sphere === "neutral"
  ) {
    return sphere;
  }
  return null;
}

export function sphereWord(sphereName: string | null | undefined): string {
  if (sphereName && sphereName.length > 0) return sphereName;
  return "Neutral";
}

/** A sphere's name for a chip or a filter the app writes: the game's five spheres in the table's language, any other name (Baggins, a fan-made sphere) as the data gives it. */
export function sphereLabel(sphereName: string | null | undefined, w: Words): string {
  switch (sphereWord(sphereName).toLowerCase()) {
    case "leadership":
      return w.plSphereLeadership;
    case "tactics":
      return w.plSphereTactics;
    case "spirit":
      return w.plSphereSpirit;
    case "lore":
      return w.plSphereLore;
    case "neutral":
      return w.plSphereNeutral;
    case "fellowship":
      return w.plSphereFellowship;
    default:
      return sphereWord(sphereName);
  }
}

// A card type's chip word in the table's language: the types the app names (the ones a deck holds, the MotK heroes chip); any other type as the data gives it.
export function typeLabel(code: string, name: string, w: Words): string {
  switch (code) {
    case "hero":
      return w.plTypeHero;
    case "ally":
      return w.plTypeAlly;
    case "attachment":
      return w.plTypeAttachment;
    case "event":
      return w.plTypeEvent;
    case "contract":
      return w.plTypeContract;
    case "player-objective":
      return w.plTypeObjective;
    case "player-side-quest":
      return w.plTypeSideQuest;
    case "motk-heroes":
      return w.plMotkHeroes;
    default:
      return name;
  }
}
