// The card types a RingsDB deck lists, in RingsDB's order, with the heading its text file writes for each (`Export/plain.txt.twig`) and the
// other names a deck file gives the same section: RingsDB's OCTGN file ("Hero", "Side Quest") and singular or plural spellings. Pure, so the
// data build reads it too (scripts/data/octgn-ids.ts).
export const DECK_SECTIONS: readonly { type: string; title: string; always: boolean; aliases: readonly string[] }[] = [
  { type: "hero", title: "Heroes", always: true, aliases: ["Hero"] },
  { type: "ally", title: "Allies", always: true, aliases: ["Ally"] },
  { type: "attachment", title: "Attachments", always: true, aliases: ["Attachment"] },
  { type: "event", title: "Events", always: true, aliases: ["Event"] },
  { type: "player-side-quest", title: "Player Side Quests", always: false, aliases: ["Player Side Quest", "Side Quest", "Side Quests"] },
  { type: "player-objective", title: "Player Objective", always: false, aliases: ["Player Objectives"] },
  { type: "contract", title: "Contract", always: false, aliases: ["Contracts"] },
  { type: "treasure", title: "Campaign", always: false, aliases: ["Treasure"] },
];

/** The type codes of the cards a RingsDB deck lists. */
export const DECK_TYPES: readonly string[] = DECK_SECTIONS.map((section) => section.type);
