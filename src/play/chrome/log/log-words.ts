// The menu words of the Log's figures and headings, for a sighted player and for a screen reader: the round's name, its quest, each player's threat. Pure.
import { groupWord, type Words } from "../../../ui/words/index.ts";
import { signed } from "../../store/log.ts";
import type { Phase } from "../../store/round-notes.ts";
import type { RoundFigures } from "../../store/round-figures.ts";
import { seatName } from "../../words/seat.ts";

/** The round a page of the Log holds, by name: "Setup", "Round 5" for the round being played and "Round 2 of 5" for one before it. */
export function pageWords(round: number, current: number, w: Words): string {
  if (round === 0) return w.logSetup;
  return round === current ? w.pausesRound({ round }) : w.logRoundOf({ round, current });
}

/** The same in the narrow panel, where two buttons and the ✕ leave the name little room: "Round 12 / 14". */
export const shortPageWords = (round: number, current: number, w: Words): string => (round === 0 || round === current ? pageWords(round, current, w) : w.logRoundShort({ round, current }));

/** A phase as the Log heads it. */
export function phaseHeading(phase: Phase, w: Words): string {
  if (phase === "Beginning of round") return w.logBeginning;
  return phase === "End of round" ? w.logEnding : groupWord(w.phaseName, phase);
}

/** "14 against 5, 9 progress", "9 against 11, failed by 2", "4 quests, 26 progress"; null for a round with no quest yet. */
export function questWords({ quests, progress }: RoundFigures, w: Words): string | null {
  const [quest] = quests;
  if (!quest) return null;
  if (quests.length > 1) return w.logQuestMany({ count: quests.length, progress });
  const { willpower, threat } = quest;
  return willpower < threat ? w.logQuestFailed({ willpower, threat, short: threat - willpower }) : w.logQuestDone({ willpower, threat, progress });
}

export const questFailed = ({ quests }: RoundFigures): boolean => quests.length === 1 && (quests[0]?.willpower ?? 0) < (quests[0]?.threat ?? 0);

/** Each player's threat at the end of the round and what the round changed: "P1 45 (+1), P2 48"; a solo game names no player. `said` names each player in full. */
export function threatWords({ threats }: RoundFigures, ally: number | undefined, w: Words): { text: string; said: string } {
  const one = threats.length === 1;
  const short = (seat: number) => (one ? "" : seat === ally ? `${seatName({ ally }, seat)} ` : `P${seat + 1} `);
  const full = (seat: number) => (one ? "" : `${seat === ally ? seatName({ ally }, seat) : w.seatLabel({ player: seat + 1 })} `);
  const words = (name: (seat: number) => string) => threats.map(({ seat, change, now }) => `${name(seat)}${now}${change === 0 ? "" : ` (${signed(change)})`}`).join(", ");
  return { text: words(short), said: words(full) };
}

/** "168, in 5 rounds", or the score alone of a run that kept no rounds. */
export const bestWords = ({ score, rounds }: { score: number; rounds: number | null }, w: Words): string => (rounds == null ? String(score) : w.logBestIn({ score, rounds }));
