// The sentences of the table pieces of Strange News in Bree (docs/scenarios/fell-summer/strange-news-in-bree.md, Table): the Town dial, the Schemes dial, the cards under Thieves in the Night and a turned ally. Pure.

/** The note of the Town dial: which side is up, and what its progress does. */
export function townNote(bree: boolean, progress: number, locked: boolean): string {
  if (bree) return `The people of Bree control the town with ${progress} of 10 progress. At 0 it flips to the Wolf-cult side. Progress over 10 is lost.`;
  const flip = locked ? "It cannot be flipped while Tribute to Gaur is in play." : "At 10 or more, after progress is placed, you may remove it all and flip it back.";
  return `The Wolf-cult controls the town. It has ${progress} progress. ${flip} A removal of more than it holds raises each player's threat by 1.`;
}

export const townName = (bree: boolean): string => (bree ? "Control the Town, Bree side:" : "Control the Town, Wolf-cult side:");

export const townNear = (progress: number): string => (progress === 1 ? "1 progress left. Losing it flips Control the Town to the Wolf-cult side." : `${progress} progress left. At 0 Control the Town flips to the Wolf-cult side.`);

/** The warning of the Wolf-cult side, which stands as long as that side is up. */
export const townWolf = (locked: boolean): string => (locked ? "The Wolf-cult controls the town. Tribute to Gaur stops it from flipping back." : "The Wolf-cult controls the town.");

export const townLimitWords = (bree: boolean): string => (bree ? "The town holds at most 10 progress" : "At 10 progress it can flip back");

export const SCHEMES_NAME = "Scheme side quests defeated:";

export function schemesNote(stage: 1 | 2, defeated: number, left: number): string {
  const next = stage === 1 ? "The first one defeated advances to stage 2A." : "At 3 in the victory display the quest advances to stage 3A.";
  return `${defeated} of 3 in the victory display. ${next} ${left} ${left === 1 ? "card is" : "cards are"} left in the Scheme Deck.`;
}

/** What a tap on a side quest with cards under it says: each card and whose it is. */
export const stashDetail = (cards: readonly string[]): string => `Holds ${cards.join(", ")}, faceup and out of play. When this quest is defeated, each player returns up to 2 of their own to their hand and the rest are discarded.`;

export const stashSpeech = (cards: readonly string[]): string => `${cards.length} held underneath: ${cards.join(", ")}`;

export const turnedDetail = (seat: string): string => `It has turncoat: an enemy engaged with ${seat}, and its text box is blank.`;

export const JACK_LOSS = "If Wolfsbane Jack leaves play, the players lose the game, even with turncoat.";
