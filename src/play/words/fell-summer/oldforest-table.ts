// The words of Secrets of the Old Forest's table (docs/scenarios/fell-summer/secrets-of-the-old-forest.md, Table): a location that is also an enemy, Grey Lady Poplar's attachments and text, and the allies Old Man Willow holds.

const POPLAR = "Grey Lady Poplar";

/** What a player can do with a location that is also an enemy where it lies. `engaged`: the players it is considered engaged with while it is the active location, or null. */
export function reachWords(zone: "staging" | "engaged" | "active", engaged: string | null, barred: boolean): string {
  if (zone === "engaged") return "It can be attacked. It cannot be travelled to while it is engaged.";
  if (zone === "staging") return barred ? "It can be engaged and then attacked. It cannot become the active location." : "It can be travelled to, or engaged and then attacked.";
  return engaged ? `It is the active location and is also engaged with ${engaged}: it can be attacked.` : "It is the active location and is engaged with no player, so it cannot be attacked.";
}

export type AlsoNumbers = { threat: number; attack: number; defense: number; cost: number; progress: number; questPoints: number };

/** The preview's line: both card types, where it can be reached, and every number (Threat, Attack, Defense, engagement cost, progress). */
export const alsoDetail = (reach: string, n: AlsoNumbers): string =>
  `Location and enemy (The Living Woods). ${reach} Threat ${n.threat}, Attack ${n.attack}, Defense ${n.defense}, engagement cost ${n.cost}. Damage on it is placed as progress: ${n.progress} of ${n.questPoints}.`;

/** The player attack sheet's line about the target. */
export const attackNote = (progress: number, questPoints: number): string => `Damage on it is placed as progress: ${progress} of ${questPoints}.`;

export const gainedDetail = (names: readonly string[]): string => `${POPLAR} has the text of each attached Forest card: ${names.join(", ")}.`;

/** One ally Old Man Willow holds, with its owner; `owner` is null for an ally no player owns. */
export const heldName = (name: string, owner: string | null): string => (owner ? `${name} (${owner} ally)` : name);
export const heldText = (count: number): string => `${count} held`;
export const heldSpeech = (names: readonly string[]): string => `${names.join(" and ")} held facedown underneath`;
export const heldDetail = (names: readonly string[]): string => `Holds ${names.join(", ")} facedown, out of play. Explore Old Man Willow to return each ally to its owner, exhausted. If he leaves play another way, they are discarded.`;

export const poplarName = `Locations attached to ${POPLAR}:`;
export const poplarLimitWords = (limit: number): string => `at ${limit} the players advance`;
export const poplarNote = (names: readonly string[], limit: number): string => {
  const list = names.length > 0 ? ` Attached: ${names.join(", ")}.` : "";
  return `${names.length} of ${limit} locations are attached to ${POPLAR}.${list} A non-unique active location that is explored is attached to her. At ${limit} the players advance.`;
};
export const poplarNearWords = (): string => "1 more attached location advances the quest";
