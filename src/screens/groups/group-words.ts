// The headings and the copy words of the Cards tab's groups in the table's language. The trees are built once per catalog from data (the English titles stay in them, which the search and the tests read);
// the screens put the words of the Language setting on them by the heading's id. Boons, Burdens and Treasures stay English (the glossary in src/ui/words/messages/it/GLOSSARY.md).
import type { Words } from "../../ui/words";

/** A heading of a type group or a scenario's group by its id; an id no table word names (a type no spec lists) keeps the data's title. */
export function typeTitle(id: string, title: string, w: Words): string {
  switch (id) {
    case "quest":
      return w.grQuestCards;
    case "enemy":
      return w.grEnemies;
    case "location":
      return w.grLocations;
    case "treachery":
      return w.grTreacheries;
    case "objective":
      return w.grObjectives;
    case "side-quest":
      return w.grSideQuests;
    case "ship":
      return w.grShipCards;
    case "nightmare":
    case "nightmare-setup":
      return w.grNightmareSetup;
    case "nightmare-cards":
      return w.grNightmareCards;
    case "campaign-card":
      return w.grCampaignCard;
    case "hero":
      return w.grHeroes;
    case "ally":
      return w.grAllies;
    case "attachment":
      return w.grAttachments;
    case "event":
      return w.grEvents;
    default:
      return title;
  }
}

/** The groups with their headings in the table's language. */
export function titledGroups<T extends { id: string; title: string }>(groups: readonly T[], w: Words): readonly T[] {
  return groups.map((group) => ({ ...group, title: typeTitle(group.id, group.title, w) }));
}

/** A campaign section's heading: its kind's word, then the box a Treasures section is printed in. */
export function sectionTitle(section: { kind: "campaign-cards" | "boons" | "burdens" | "treasures" | "other"; box?: string | undefined }, w: Words): string {
  const word = section.kind === "campaign-cards" ? w.pathCards : section.kind === "other" ? w.dkTypeOther : section.kind === "boons" ? "Boons" : section.kind === "burdens" ? "Burdens" : w.plTreasures;
  return section.box == null ? word : `${word} · ${section.box}`;
}
