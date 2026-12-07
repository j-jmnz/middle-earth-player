// Rules: alep.faq-300071, rr.guarded, rr.damage (data/rules/entries.json); ledger lines 300071:A:1, 300071:A:2, 300080:A:1, 300091:B:1, 300092:B:2, 300093:B:3, 300041:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md, Table).
// The words of the pieces The Horse Lord's Ire holds on the table (mounts.ts beside it). Pure.
const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** The disc of the Mounts dial on a stage that holds the players back: the Mounts they control against the number the stage needs. */
export const mountsDiscWords = (held: number, need: number): string => `${held}/${need}`;

export const mountsLimitWords = (stage: string, need: number): string => `${stage} cannot be defeated unless the players control ${need} Mounts`;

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

/** The pill on Orc Battalion: the characters attacking it against the 3 it needs (300041:A:1). */
export const attackersPill = (now: number, need: number): string => `Atk ${now}/${need}`;

export const attackersSpeech = (now: number, need: number): string => `Takes no combat damage while fewer than ${need} characters attack it: ${now} of ${need} attack it now`;

export const attackersDetail = (now: number, need: number): string =>
  now >= need
    ? `${need} or more characters attack it, so it takes combat damage.`
    : `It takes no combat damage while fewer than ${need} characters attack it (${now} of ${need} now): an attack by fewer than ${need} deals it no damage, and each attacker still takes 1 damage as it is declared.`;

/** The result line of an attack on Orc Battalion by fewer characters than it needs: the engine deals no combat damage, whatever the numbers say. */
export const attackersShortResult = (enemy: string, now: number, need: number): string => `No damage: ${enemy} needs ${need} attackers (${now} of ${need})`;

/** The note of the attack sheet: the rule, said before any character is picked. */
export const attackersRuleNote = (need: number): string => `Fewer than ${need} attackers deal it no damage. Each attacker takes 1 damage when declared.`;

/** What the travel choice says when the players must travel to a non-vast location (300081:A:1, 300082:A:1). */
export const forcedTravelNote = (cards: string): string => `${cards}: the players must travel to a non-vast location, so a vast location cannot be chosen.`;
export const forcedTravelReason = (cards: string): string => `${cards} makes the players travel to a non-vast location`;

/** What each of the four Rohan locations does at the end of the travel phase while no vast location is active (the errata, alep.errata.300021 to 300024). */
export const ENDS_TRAVEL: Readonly<Record<string, string>> = {
  "300021": "each player deals 1 damage to a character they control",
  "300022": "each player exhausts an ally they control",
  "300023": "each player chooses and discards 1 card from their hand",
  "300024": "each player raises their threat by 1",
};

/** The warning of the travel choice: with no vast active location at the end of the travel phase, these cards take effect. */
export const noVastWords = (effects: readonly string[]): string => `No vast active location at the end of the travel phase: ${effects.join("; ")}.`;

/** The short form of that warning for the Travel readout beside the choice: how many Forced effects take effect, and when. */
export const noVastShort = (count: number): string => `No vast location active: ${count} Forced ${count === 1 ? "effect" : "effects"} follow`;
