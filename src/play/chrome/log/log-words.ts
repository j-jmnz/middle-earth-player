// The menu words of the Log's figures and headings, for a sighted player and for a screen reader: the round's name, its quest, each player's threat. Pure.
import { groupWord, type Words } from "../../../ui/words/index.ts";
import type { Phase } from "../../store/log/round-notes.ts";
import type { RoundFigures } from "../../store/log/round-figures.ts";
import { seatName } from "../../words/seat.ts";

/** The round by name: "Setup", "Round 5". */
export const roundWords = (round: number, w: Words): string => (round === 0 ? w.logSetup : w.pausesRound({ round }));

/** A phase as the Log heads it. */
export function phaseHeading(phase: Phase, w: Words): string {
  if (phase === "Beginning of round") return w.logBeginning;
  return phase === "End of round" ? w.logEnding : groupWord(w.phaseName, phase);
}

/** "14 against 5", each quest of the round; null for a round with none. */
export const questWords = ({ quests }: RoundFigures, w: Words): string | null => (quests.length === 0 ? null : quests.map((quest) => w.logAgainst(quest)).join(", "));

/** Each player's threat, "45, 48". `said` names each player; a solo game names none. */
export function threatWords({ threats }: RoundFigures, ally: number | undefined, w: Words): { text: string; said: string } {
  const name = (seat: number) => (threats.length === 1 ? "" : `${seat === ally ? seatName({ ally }, seat) : w.seatLabel({ player: seat + 1 })} `);
  return { text: threats.map(({ now }) => now).join(", "), said: threats.map(({ seat, now }) => `${name(seat)}${now}`).join(", ") };
}
