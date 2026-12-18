// The two seat counts by name: one local seat (true solo) or two on the same phone (two-handed). brief: Product. The words are the share card's (src/campaign/feats/share/fields.ts), which the bot's card prints too.
import { SHARE_WORDS } from "../../campaign/feats/share/fields";
import { wordsNow, type Words } from "../../ui/words";

export const SEAT_WORDS = [SHARE_WORDS.trueSolo, SHARE_WORDS.twoHanded] as const;

export type SeatWord = (typeof SEAT_WORDS)[number];

export function seatWord(seatCount: 1 | 2): SeatWord {
  return seatCount === 1 ? SHARE_WORDS.trueSolo : SHARE_WORDS.twoHanded;
}

export function seatCountOf(word: SeatWord): 1 | 2 {
  return word === SHARE_WORDS.trueSolo ? 1 : 2;
}

/** The seat count as the table of words says it ("True solo" or "Solitario"); `seatWord` stays the share card's English, which is also the option's stored value. */
export function seatLabel(seatCount: 1 | 2, w: Words = wordsNow()): string {
  return seatCount === 1 ? w.seatSolo : w.seatTwo;
}
