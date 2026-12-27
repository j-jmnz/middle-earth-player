// Rules: rr.cannot, rr.modifiers (data/rules/entries.json).
// The flags a card's pills and preview say: the "cannot"s an effect put on it, the one "must" and the notes, each with its icon, its words and the way it is drawn.
import type { IconName } from "../../../ui/icon-map.ts";

export type FlagStat = "nextAttackBonus" | "cannotAttack" | "cannotTakeDamage" | "cannotTakeNonCombatDamage" | "cannotBeEngaged" | "cannotBeOptionallyEngaged" | "damageLimit" | "cancelsDamage" | "mustCommit" | "cannotQuest" | "noPlayerAttachments" | "bilboLimitedToGollum" | "resourcesPooled" | "pooledResources" | "excessDamagesAflame";

// The short word on the pill of a card that must commit to the quest (A Fell Dread, 101163:A:1): a "must", not a "cannot", so it is drawn as the Willpower icon and this word on an accent pill, never struck through.
export const MUST_COMMIT_WORD = "Quest";

// How a flag is drawn on the card: a "cannot" is its icon in danger, struck through; a "must" (`mustCommit`) is an accent pill with the icon and MUST_COMMIT_WORD; a "note" is a fact about the card that bars nothing (its resources count on another card, where its
// excess damage goes): its icon in bone on a night pill, never struck through (docs/design-system-table.md, Tokens and effects).
export type FlagKind = "cannot" | "must" | "note";

// A flag an effect put on the card, with the icon of the thing it is about.
export type FlagBadge = { flag: FlagStat; icon: IconName; word: string; kind: FlagKind };

export const FLAGS: readonly FlagBadge[] = [
  { flag: "cannotAttack", icon: "attack", kind: "cannot", word: "Cannot attack" },
  // Bilbo Baggins in the riddle area (131030:B:3, hob.riddle-area): the stage's other limits on him, as the preview lists them.
  { flag: "cannotQuest", icon: "willpower", kind: "cannot", word: "Cannot quest" },
  { flag: "noPlayerAttachments", icon: "attachment", kind: "cannot", word: "Takes no attachments from players" },
  { flag: "bilboLimitedToGollum", icon: "defense", kind: "cannot", word: "Defends against and takes damage from Gollum only" },
  { flag: "cannotTakeDamage", icon: "hitPoints", kind: "cannot", word: "Takes no damage" },
  { flag: "cannotTakeNonCombatDamage", icon: "hitPoints", kind: "cannot", word: "Takes only combat damage" },
  { flag: "cannotBeEngaged", icon: "engagementCost", kind: "cannot", word: "Cannot be engaged" },
  { flag: "cannotBeOptionallyEngaged", icon: "engagementCost", kind: "cannot", word: "Cannot be optionally engaged" },
  { flag: "damageLimit", icon: "hitPoints", kind: "cannot", word: "Takes at most %n damage at a time" },
  // Dragon Scales (18059:A:2), the shield badge (the Defense icon, not the hit points icon of the damage-limit badges): all the damage the attached enemy would take is canceled, then the Scales are discarded.
  { flag: "cancelsDamage", icon: "defense", kind: "cannot", word: "Cancels all the damage it would take, once" },
  // A Fell Dread (101163:A:1): the attached hero cannot be left out of the quest commitment while it is able to commit.
  { flag: "mustCommit", icon: "willpower", kind: "must", word: "Must commit to the quest" },
  // Sahir's Advance, Nightmare (904802:B:1): the resources on Na'asiyah count as on Captain Sahir too, and are taken from him as if on him. Elite Marauder (904805:A:1): its excess combat damage goes to an Aflame location in the staging area.
  { flag: "resourcesPooled", icon: "resource", kind: "note", word: "Its resources count on Captain Sahír too" },
  { flag: "pooledResources", icon: "resource", kind: "note", word: "Counts Na'asiyah's resources as its own" },
  { flag: "excessDamagesAflame", icon: "hitPoints", kind: "note", word: "Excess damage goes on an Aflame location" },
  // Tides of Fate (12007:A:1), Swift and Strong (19090:A:1): Attack kept for the character's next attack this phase, which its Attack does not show until it attacks.
  { flag: "nextAttackBonus", icon: "attack", kind: "note", word: "+%n Attack for its next attack" },
];

// A flag's words; "%n" is the amount the effect holds (a damage limit, an Attack bonus).
export function flagWord(word: string, amount: number): string {
  return word.replace("%n", String(amount));
}
