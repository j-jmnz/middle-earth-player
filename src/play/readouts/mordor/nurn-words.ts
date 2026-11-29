// Rules: docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md (Table); ledger lines 22148:A:2, 22159:B:2, 22159:B:3, 22160:B:2, 22158:A:2, 22159:A:1, 22161:A:1, 22161:A:2. The words of The Fortress of Nurn's top-bar dials, seat marks and card pills (nurn.ts and nurn-cards.ts beside them). Pure.
// No sentence here says anything of a Storm the Castle card's B side: the side stays hidden until the card is flipped.
const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** The titles of the four Storm the Castle side quests on their B side, shown once the card is flipped (the scans print them; side A has the one title for all four). */
export const STORM_B_NAMES: Readonly<Record<string, string>> = { "22161": "Castle Garrison", "22162": "Lethal Counterattack", "22163": "No Quarter", "22164": "Stronghold of Mordor" };

/** The who of a seat: "you" solo, "Player 2" two-handed. */
export const seatWho = (seats: number, seat: number): string => (seats > 1 ? `Player ${seat + 1}` : "you");

export const castlesLimitWords = (): string => "3 Castle side quests in the victory display let stage 1B be defeated at the end of the round";

/** What a tap on the Castles dial says: the Castle side quests in the victory display against the 3 stage 1B needs, and where the stage stands. */
export const castlesWords = (castles: number, progress: number, points: number, side: "A" | "B", deck: string): string => {
  const have = `${plural(castles, "Castle side quest", "Castle side quests")} in the victory display. ${deck}`;
  if (side === "A") return `${have} Stage 1B cannot be defeated unless it is the end of the round and 3 Castle side quests are in the victory display.`;
  const full = progress >= points;
  const state = full ? "The stage is full and waits for 3 Castle side quests and the end of the round." : `The stage holds ${progress} of ${points} progress; with 3 progress the main quest cannot be chosen as the current quest.`;
  return `${have} ${state} At the end of the round with 3 or more it is defeated.`;
};

/** The warning of a full stage 1B: it waits and the dial says what for. */
export const castlesFullWords = (castles: number): string => `Stage 1B is full. It waits for 3 Castle side quests in the victory display (${castles} now) and the end of the round.`;

/** What a tap on the Ulchor dial says: his Threat X now. */
export const ulchorXWords = (x: number, castles: number): string => `Thane Ulchor's Threat is X: ${x}, 1 more than the ${plural(castles, "Castle side quest", "Castle side quests")} in the victory display. He cannot leave the staging area while stage 1B is the quest.`;

export const damageLimitWords = (progress: number): string => `Thane Ulchor takes no more damage than the ${plural(progress, "progress token", "progress tokens")} on the stage`;

/** What a tap on the damage dial of stage 2B says: the stage first (the cap is its progress), then Thane Ulchor's damage against it. */
export const damageWords = (damage: number, progress: number, hitPoints: number): string =>
  `Thane Ulchor takes no more damage than the ${progress} progress on this stage (0: none). ${plural(damage, "damage token", "damage tokens")} on him now, ${hitPoints} hit points. The players win when he is defeated.`;

export const damageFullWords = (progress: number): string => (progress === 0 ? "Thane Ulchor takes no damage: there is no progress on the stage." : "Thane Ulchor takes no more damage until the stage holds more progress.");

/** What a tap on the Dungeons dial says: the progress placed this round against the 4 allowed. */
export const dungeonsWords = (placed: number, cap: number): string => `${placed} of the ${cap} progress that can be placed on the current quest this round, the main quest or a side quest. The Dungeons of Dol Rhugar holds the cap while it is in play.`;

/** The cards under the quest deck, said in the Castles dial's note: the total and each seat's count. */
export const deckLine = (held: number, perSeat: readonly string[]): string => `${plural(held, "card", "cards")} ${held === 1 ? "lies" : "lie"} facedown under the quest deck${perSeat.length > 1 ? ` (${perSeat.join(", ")})` : ""}.`;

/** The seat mark: the facedown cards of the seat under the Castle side quests ("P1 · Under 3", solo "Under 3"). */
export const underMarkLabel = (seat: number | null, held: number): string => `${seat == null ? "" : `P${seat + 1} · `}Under ${held}`;

export const underMarkCaption = (held: number): string => `Under ${held}`;

/** What a tap on the seat mark says: the cards of the seat under the Castle side quests and under the quest deck, never which. */
export const underMarkWords = (seats: number, seat: number, castle: number, deck: number): string => {
  const who = seats > 1 ? `Player ${seat + 1} has` : "You have";
  const own = seats > 1 ? "their" : "your";
  return `${who} ${plural(castle, "card", "cards")} of ${own} deck facedown under the Castle side quests and ${plural(deck, "card", "cards")} under the quest deck. When a Castle side quest is defeated its cards are shuffled back into ${own} deck.`;
};

/** The pill a Castle side quest wears: the facedown cards under it, and "+1" while the faceup Power of Mordor card lies there too. */
export const pillText = (held: number, power: boolean): string => `${held} under${power ? " +1" : ""}`;

/** The count form of that pill, for a card too narrow for its words: the facedown cards and "+1" while the faceup Power of Mordor card lies there too. */
export const pillCount = (held: number, power: boolean): string => `${held}${power ? "+1" : ""}`;

/** The ordinal name of a Storm the Castle on its A side: the four share one title and one face, so they are told apart by their place in the staging area ("1st Storm the Castle"). */
export const stormOrdinal = (place: number, name: string): string => `${["1st", "2nd", "3rd", "4th"][place] ?? `${place + 1}th`} ${name}`;

/** What the preview of a Castle side quest says of the cards under it: each seat's facedown cards and where they go when it is defeated, solo without the player. */
export const castleHeldWords = (seats: number, seat: number, held: number): string => {
  const cards = plural(held, "card", "cards");
  return seats > 1 ? `Player ${seat + 1}: ${cards} facedown under it. When it is defeated they are shuffled into Player ${seat + 1}'s deck.` : `${cards} facedown under it. When it is defeated they are shuffled into your deck.`;
};

/** The faceup Power of Mordor card under a Castle side quest, by name. */
export const castlePowerWords = (name: string): string => `Faceup under it: ${name}.`;

/** What a reader hears of that pill: the counts of each seat, never a title of a facedown card; the faceup Power of Mordor card is named. */
export const pillSpeech = (held: number, perSeat: readonly string[], power: string | null): string => {
  const down = held === 0 ? "No cards facedown under it" : `${plural(held, "card", "cards")} facedown under it${perSeat.length > 1 ? ` (${perSeat.join(", ")})` : ""}`;
  return `${down}.${power ? ` The faceup Power of Mordor card ${power} lies under it, out of play; it is revealed when this quest becomes the current quest.` : ""}`;
};
