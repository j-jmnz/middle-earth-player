import { plural } from "../../words/list.ts";

export const STAGES_TITLE = "The stages";

export const STAGES_LEGEND: readonly string[] = [
  "The stages run west (left) to east (right). The number after a name is the stage number: it never changes, even when a stage to the west or east is gone.",
  "P1 and P2 are the players at the stage; the disc and number are the damage on its main quest (none: no disc); Threat is the threat in its staging area.",
];

/** "P1", or "You" with one player. */
export const seatWord = (seat: number, twoHanded: boolean): string => (twoHanded ? `P${seat + 1}` : "You");

const place = (at: number, count: number): string => (count < 2 ? "" : at === 0 ? ", the westmost stage" : at === count - 1 ? ", the eastmost stage" : "");

/** What a screen reader hears of one tile. */
export function tileWords(name: string, num: number, at: number, count: number, damage: number, threat: number, active: string | null, players: readonly string[], staged: number): string {
  return [`${name}, stage ${num}${place(at, count)}`, plural(damage, "damage", "damage"), `${threat} threat in its staging area (${plural(staged, "card")})`, active ? `active location ${active}` : "no active location", players.length > 0 ? `${players.join(" and ")} at this stage` : "no player at this stage"].join("; ");
}

/** One stage in a list of the panel. */
export function stageLine(name: string, num: number, at: number, count: number, damage: number, threat: number, active: string | null, players: readonly string[], staged: readonly string[]): string {
  const where = players.length > 0 ? `${players.join(" and ")} here` : "no player here";
  return `${name} (stage ${num}${place(at, count)}): ${damage} damage, ${threat} threat; ${where}; active location: ${active ?? "none"}; staging area: ${staged.length > 0 ? staged.join(", ") : "empty"}.`;
}

/** The first words of the panel, read aloud. */
export const stageWords = (name: string, num: number, at: number, count: number, damage: number, threat: number): string => `${name}, stage ${num}${place(at, count)}: ${damage} damage, ${threat} threat.`;

/** The dial's note: the stages in play, west to east. */
export const stagesNote = (stages: readonly { name: string; num: number }[]): string => `${plural(stages.length, "stage")} in play, west to east: ${stages.map((one) => `${one.name} (${one.num})`).join(", ")}.`;

export const holdLimitWords = "8 progress tokens on Hold the North, with fewer enemies in play than stages, win the game";

export const holdNearWords = (enemies: number, stages: number): string => `Hold the North holds 8 tokens, but ${plural(enemies, "enemy", "enemies")} in play is not fewer than the ${stages} stages.`;

/** The note of the North dial: the tokens and the enemy count against the win check. */
export function holdNote(progress: number, enemies: number, stages: number): string {
  const tokens = progress >= 8 ? "Hold the North holds 8 or more progress tokens" : `Hold the North holds ${plural(progress, "progress token")} of the 8 it needs`;
  const count = `${plural(enemies, "enemy", "enemies")} in play against ${plural(stages, "stage")}: the players win with 8 tokens and fewer enemies than stages.`;
  return `${tokens}. ${count}`;
}
