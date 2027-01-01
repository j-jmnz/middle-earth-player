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

function objectiveLabel(name: string, w: Words): string {
  switch (name) {
    case "Objective Ally":
      return w.plTypeObjectiveAlly;
    case "Objective Hero":
      return w.plTypeObjectiveHero;
    case "Objective Location":
      return w.plTypeObjectiveLocation;
    default:
      return w.plTypeQuestObjective;
  }
}

// A card type's chip word in the table's language: the types the app names; any other type as the data gives it. One code can hold several types (an objective that is an ally, the campaign cards under
// the treasure code), so those are told by the data's name.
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
    case "enemy":
      return w.plTypeEnemy;
    case "location":
      return w.plTypeLocation;
    case "treachery":
      return w.plTypeTreachery;
    case "quest":
      return w.plTypeQuest;
    case "encounter-side-quest":
      return w.plTypeEncounterSideQuest;
    case "campaign":
      return w.plTypeCampaign;
    case "treasure":
      return name === "Campaign" ? w.plTypeCampaign : w.plTypeTreasure;
    case "objective":
      return objectiveLabel(name, w);
    default:
      return name;
  }
}
