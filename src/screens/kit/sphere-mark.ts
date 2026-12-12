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
