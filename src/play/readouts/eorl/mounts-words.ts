// Rules: alep.faq-300071, rr.guarded, rr.damage (data/rules/entries.json); ledger lines 300071:A:1, 300071:A:2, 300080:A:1, 300091:B:1, 300092:B:2, 300093:B:3, 300041:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md, Table).
// The words of the pieces The Horse Lord's Ire holds on the table (mounts.ts beside it). Pure.
const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** The disc of the Mounts dial on a stage that holds the players back: the Mounts they control against the number the stage needs. */
export const mountsDiscWords = (held: number, need: number): string => `${held}/${need}`;

export const mountsLimitWords = (stage: string, need: number): string => `${stage} cannot be defeated unless the players control ${need} Mounts`;

/** The quest result's reason on stage 1B and 2B while the progress would defeat the stage but the players control too few Mounts (300091:B:1, 300092:B:2). */
export const stageHeldWords = (stage: string, need: number): string => `${stage} cannot be defeated until the players control ${need} Mount objectives`;

/** The panel lines of the Mounts dial: the count, and what the stage needs (null on a stage with no hold). */
export function mountsLines(held: number, uncontrolled: number, stage: string | null, need: number | null): readonly string[] {
  return [
    `The players control ${plural(held, "Mount", "Mounts")}`,
    ...(need != null && stage != null ? [`${stage} cannot be defeated until they control ${need}`] : []),
    uncontrolled > 0 ? `${plural(uncontrolled, "Mount", "Mounts")} in play no player controls` : "Every Mount in play is controlled",
  ];
}

/** Where a Mount is, one panel list for each Mount (its name is the heading): held by a hero, unclaimed in the staging area, or guarded by a card. */
export const heldLine = (hero: string, owner: string | null): string => `Held by ${hero}${owner ? ` (${owner})` : ""}`;
export const looseLine = "In the staging area, waiting to be claimed";
export const guardedLine = (guard: string): string => `Guarded by ${guard}: no player controls it`;

/** What Stolen Steeds does at the end of the round (300071:A:2), read now, as one line: progress for each Mount the players control and threat for each one they do not. */
export function roundEndLine(held: number, uncontrolled: number): string {
  const progress = held > 0 ? `${held} progress goes on the active location first, the excess on the quest card` : "No progress";
  const threat = uncontrolled > 0 ? `each player's threat rises by ${uncontrolled}` : "no threat rise";
  return `${progress}; ${threat}`;
}

/** The warning that something is due at the end of the round for Mounts no player controls. */
export const stolenWords = (uncontrolled: number): string =>
  `${plural(uncontrolled, "Mount", "Mounts")} in play no player controls: at the end of the round each player's threat rises by ${uncontrolled}. Claim or free a Mount to avoid it.`;

/** The warning on stage 3B while an enemy guards a Mount (300093:B:3): the players lose at once. */
export const MOUNT_ON_ENEMY_WORDS = "A Mount guarded by an enemy loses the game for the players.";

/** The loss reason stage 3B records (300093:B:3): the Defeat sheet names the Mount and the enemy after it. */
export const MOUNT_LOSS_REASON = "A Mount objective is attached to an enemy";
export const mountLossNote = (mount: string, enemy: string): string => `${mount} is a guarded objective of ${enemy}: a Mount held by an enemy loses the game.`;

/** The pill on Orc Battalion: the characters attacking it against the 3 it needs (300041:A:1). */
export const attackersPill = (now: number, need: number): string => `Atk ${now}/${need}`;
/** The shape of that pill: the table draws it in the foot pill column, beside "No dmg", not on the name row. */
export const ATTACKERS_PILL = /^Atk \d+\/\d+$/;

export const attackersSpeech = (now: number, need: number): string => `Takes no combat damage while fewer than ${need} characters attack it: ${now} of ${need} attack it now`;

export const attackersDetail = (now: number, need: number): string =>
  now >= need
    ? `${need} or more characters attack it, so it takes combat damage.`
    : `It takes no combat damage while fewer than ${need} characters attack it (${now} of ${need} now): an attack by fewer than ${need} deals it no damage, and each attacker still takes 1 damage as it is declared.`;

/** The result line of an attack on Orc Battalion by fewer characters than it needs: the engine deals no combat damage, whatever the numbers say. */
export const attackersShortResult = (enemy: string, now: number, need: number): string => `No damage: ${enemy} needs ${need} attackers (${now} of ${need})`;

/** The note of the attack sheet: the rule, said before any character is picked. */
export const attackersRuleNote = (need: number): string => `Fewer than ${need} attackers deal it no damage. Each attacker takes 1 damage when declared.`;

/** Why a vast location cannot be chosen (300081:A:1, 300082:A:1): the card in play that makes the players travel to a non-vast location. One sentence, said on the readout and as the reason of each vast location the sheet lists. */
export const forcedTravelLine = (cards: readonly string[]): string => `A vast location cannot be chosen while ${cards.join(" and ")} ${cards.length === 1 ? "is" : "are"} in play`;

/** What each of the four Rohan locations does at the end of the travel phase while no vast location is active, as a verb phrase after its name (the errata, alep.errata.300021 to 300024). */
export const ENDS_TRAVEL: Readonly<Record<string, string>> = {
  "300021": "deals 1 damage",
  "300022": "exhausts an ally",
  "300023": "discards a card",
  "300024": "raises threat by 1",
};

/** The same effects without the card's name, for the second tap when the names do not fit the dock (all four locations in play). */
export const ENDS_TRAVEL_BARE: Readonly<Record<string, string>> = {
  "300021": "1 damage",
  "300022": "exhaust an ally",
  "300023": "discard a card",
  "300024": "raise threat by 1",
};

/** The longest second-tap line that holds at the dock's narrowest width (568 px wide), in characters. */
const TAP_LINE_MAX = 90;

/** The second tap of the travel choice: each card with what it does to each player; with so many that the names do not fit, "Each player:" and the effects alone. `entries` are the card's name, its code. */
export function noVastWords(entries: readonly { name: string; code: string }[]): string {
  const named = entries.map((entry) => `${entry.name} ${ENDS_TRAVEL[entry.code]}`).join(", ");
  return named.length <= TAP_LINE_MAX ? named : `Each player: ${entries.map((entry) => ENDS_TRAVEL_BARE[entry.code]).join(", ")}`;
}

/** The readout's condition: what follows when the travel ends with no vast location active. */
export const noVastShort = (count: number): string => `If no vast location is active: ${count} Forced ${count === 1 ? "effect follows" : "effects follow"}`;
