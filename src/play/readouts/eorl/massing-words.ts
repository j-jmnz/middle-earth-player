// Rules: rr.damage, rr.constant-ability, rr.reveal (data/rules/entries.json); ledger lines 305168:A:1, 305168:A:2, 305179:A:1, 305180:B:2 (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Table).
// The words of Mustering of the Rohirrim's table pieces: the Massing dial, the Mustering side quests list, the Traitors and Assassins list, the previews, the beats and the Defeat note. Pure strings; massing.ts reads the table.

import { MASSING_LIMIT } from "../../../rules/families/eorl/massing/check.ts";

/** The damage tokens that bring a Massing card (305168:A:2), the engine's limit. */
export { MASSING_LIMIT };
export const MASSING_NAME = "Massing at the Isen";
export const MASSING_LOSS_REASON = "The Massing deck was empty when Massing at the Isen called for a card";

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;
const cardsLeft = (left: number): string => `${plural(left, "Massing card", "Massing cards")} left`;

export const MASSING_LABEL = "Massing";
export const MASSING_TITLE = "Massing at the Isen";
export const massingDiscWords = (tokens: number): string => `${tokens}`;
export const massingLimitWords = `${MASSING_LIMIT} tokens reveal a Massing card`;

/** The lines of the Massing panel: the tokens against 5 and the cards left in the Massing deck, with the loss when none is left. */
export function massingLines(tokens: number, left: number): string[] {
  return [
    `${tokens} of ${MASSING_LIMIT} damage tokens on ${MASSING_NAME}.`,
    left > 0
      ? `At ${MASSING_LIMIT} tokens, all ${MASSING_LIMIT} come off and 1 Massing card is revealed. ${cardsLeft(left)}.`
      : `No Massing card is left. At ${MASSING_LIMIT} tokens the players lose the game.`,
  ];
}

/** When the next token comes (305168:A:1, Forced at the end of each round): one a round, and at 4 tokens the 5th at the latest. */
export const nextTokenWords = (tokens: number): string => (tokens >= MASSING_LIMIT - 1 ? "The end of this round adds the 5th at the latest" : "Each round ends with +1 token here (Forced)");

/** The headed lists of the Massing panel (the panel reads each list as a line of names): the tokens with the next one due, the cards left and what the 5th token does. */
export function massingPanel(tokens: number, left: number): { heading: string; lines: string[] }[] {
  return [
    { heading: "Damage tokens", lines: [`${tokens} of ${MASSING_LIMIT}. ${nextTokenWords(tokens)}`] },
    { heading: "Massing cards left", lines: [`${left}`] },
    { heading: `At ${MASSING_LIMIT} tokens`, lines: [left > 0 ? `${MASSING_LIMIT} tokens come off and 1 Massing card is revealed` : "No Massing card is left: the players lose the game"] },
  ];
}

export const massingNearWords = (tokens: number, left: number): string => `${plural(tokens, "token", "tokens")} on ${MASSING_NAME}. 1 more token reveals a Massing card (${cardsLeft(left)}).`;
export const massingEmptyWords = (tokens: number): string => `No Massing card is left. When ${MASSING_NAME} reaches ${MASSING_LIMIT} tokens (now ${tokens}) the players lose the game.`;
export const MASSING_FOOT = "Every other card that places a token here counts toward the same 5. A token never discards Massing at the Isen.";

/** The preview line of Massing at the Isen. */
export const massingDetail = (tokens: number, left: number): string => `${massingLines(tokens, left).join(" ")}`;

export const MUSTERING_LABEL = "Mustering";
/** The caption under the dial: short enough for the top bar, and not the word "must". */
export const MUSTERING_SHORT = "Quests";
export const MUSTERING_TITLE = "Mustering side quests";
/** The Mustering panel's title while the Foes lists join it (two or more seats). */
export const MUSTERING_FOES_TITLE = "Side quests, Traitors and Assassins";
export const musteringDiscWords = (done: number): string => `${done}/3`;
export const MUSTERING_LIMIT_WORDS = "3 side quests to defeat";
export const MUSTERING_FOOT = "When a Mustering side quest is defeated it flips to an objective that stays in play. With none set aside, the main quest advances to stage 3.";

export type QuestStatus = { kind: "set aside"; flipsTo?: string } | { kind: "play"; progress: number; points: number } | { kind: "flipped"; where: string | null } | { kind: "gone" };

/** The list a Mustering side quest stands in, and its entry there: the name, with its progress or the place it holds when that says more. */
export function questEntry(name: string, status: QuestStatus): { heading: string; text: string } {
  if (status.kind === "set aside") return { heading: "Set aside", text: status.flipsTo ? `${name} (flips to ${status.flipsTo})` : name };
  if (status.kind === "play") return { heading: "In play", text: `${name} (${status.progress} of ${status.points} progress)` };
  if (status.kind === "flipped") return { heading: "Flipped, an objective in play", text: status.where ? `${name} (${status.where})` : name };
  return { heading: "Out of play", text: name };
}

export const musteringNote = (set: number, play: number, flipped: number): string => `Mustering side quests: ${set} set aside, ${play} in play, ${flipped} flipped.`;

export const FOES_LABEL = "Foes";
export const FOES_TITLE = "Traitors and Assassins";
export const foesNote = (inPlay: number, assassinsSet: number): string => `${plural(inPlay, "Traitor or Assassin", "Traitors and Assassins")} in play. ${plural(assassinsSet, "Assassin", "Assassins")} set aside.`;
export const FOES_FOOT = "Stage 3 adds every set-aside Assassin to the staging area. Stage 3B cannot be defeated while an Assassin is in play.";

/** The list a Traitor or an Assassin stands in (set aside, in play, out of play) and its entry there: the name, with the player it is engaged with or the staging area. */
export function foeEntry(name: string, where: "staging" | "set aside" | "gone" | { seat: number; seats: number }): { heading: string; text: string } {
  if (where === "set aside") return { heading: "Set aside", text: name };
  if (where === "gone") return { heading: "Out of play", text: name };
  if (where === "staging") return { heading: "In play", text: `${name} (staging area)` };
  return { heading: "In play", text: `${name} (engaged${where.seats > 1 ? ` with Player ${where.seat + 1}` : ""})` };
}

export const MASSING_BEAT_TITLE = "Massing at the Isen";
// A last-move strip is one row of about 38 characters with its title (844 x 390): the lead sentence of each line is short, so it reads whole there.
export const massingRevealLine = (name: string, left: number, turned = false): string => `${turned ? "An ally turned." : `${MASSING_LIMIT} tokens off.`} ${name} was revealed from the Massing deck${turned ? `, and ${MASSING_LIMIT} tokens came off` : ""}. ${cardsLeft(left)}.`;
// The loss itself is said once, in the Defeat note (massingLossNote); the beat tells what happened.
export const massingLostLine = `No card left. ${MASSING_LIMIT} tokens came off ${MASSING_NAME} and no Massing card was left to reveal.`;
export const flipLine = (back: string, what: string): string => `Defeated. ${back} stays in play as ${what}.`;
export const TRAITOR_TITLE = "Foes";
export const engagesLine = (name: string, seat: number, seats: number): string => `${name} engages ${seats > 1 ? `Player ${seat + 1}` : "you"}`;
export const movesLine = (name: string, from: number, to: number): string => `${name} leaves Player ${from + 1} and engages Player ${to + 1}`;
export const BETRAYAL_TITLE = "Bitter Betrayal";
export const betrayalEnemyLine = (name: string, seat: number, seats: number): string => `${name} turns on ${seats > 1 ? `Player ${seat + 1}` : "you"} and lies in the staging area as an enemy`;
export const betrayalGoneLine = (name: string): string => `${name} is removed from the game`;
export const massingLossNote = `The players lose the game: ${MASSING_NAME} reached ${MASSING_LIMIT} tokens and no Massing card was left to reveal.`;
