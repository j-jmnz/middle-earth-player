// What the live signals say (docs/design-system-table.md, Live signals; docs/plans/online-multiplayer.md, 12): the label on the other player's mark, the card menu's rows, Point, and the prepared answer in the dock. A name is the
// other player's display name; a card in a hand is never named, only "a card in hand" (a hand's cards are the owner's until Open hands is on).

/** The kinds of card a drag names, as the printed type says it. Any other type reads "a card". */
const KINDS: Readonly<Record<string, string>> = {
  ally: "an ally",
  hero: "a hero",
  attachment: "an attachment",
  event: "an event",
  "player-side-quest": "a side quest",
};

/** The label on a ring the other player's pointer, finger or pick is on: the name alone. */
export const markName = (name: string): string => name;
/** The label while the other player has a card open large. */
export const readsMark = (name: string): string => `${name} reads this card`;
/** The label on a card the other player drags. `type` is the card's printed type, or null when it is in a hand that is closed. */
export const movesMark = (name: string, type: string | null): string => `${name} moves ${(type !== null ? KINDS[type] : null) ?? "a card"}`;
/** The label of a place where the other player holds a card of a hand that is closed. */
export const handMark = (name: string): string => `${name} · a card in hand`;
/** What a screen reader hears when the other player points at a card. */
export const pointsAtCard = (name: string, title: string): string => `${name} points at ${title}`;
/** The label of Point. */
export const pointMark = (name: string): string => `${name} points here`;

/**
 * The words for a place of the table that is not a card, as the player who reads them says it: "your" for this player's own, the other player's name for theirs. `owner` is the seat the place belongs to (null for a
 * place the players share); `mine` is whether that is the reader (a spectator reads the name).
 */
const PLACES = {
  quest: "the quest",
  staging: "the staging area",
  location: "the active location",
  location2: "the second active location",
  engaged: "engagement area",
  deck: "deck",
  discard: "discard pile",
  threat: "threat dial",
  encounterDeck: "the encounter deck",
  encounterDiscard: "the encounter discard pile",
} as const;
export type PlaceWord = keyof typeof PLACES;
export const placeName = (place: PlaceWord, owner: { name: string; mine: boolean } | null): string => (owner === null ? PLACES[place] : `${owner.mine ? "your" : `${owner.name}'s`} ${PLACES[place]}`);
/** What a screen reader hears, and the chip says, when the other player points at a place. */
export const pointsAtPlace = (name: string, place: string): string => `${name} points at ${place}`;
/** The label of the other player's armed dock button. */
export const aboutToWords = (name: string, what: "pass" | "act"): string => (what === "pass" ? `${name} is about to pass` : `${name} is about to act`);

export const VIEW_CARD = "View the card";
export const POINT_AT_CARD = "Point at this card";
/** The row that points at a place, naming it as the reader says it ("Point at the staging area", "Point at your threat dial"). */
export const pointAtPlaceRow = (place: string): string => `Point at ${place}`;
/** The chip on this player's own Point at a card, and at a place, for the moment it shows on their table. */
export const YOU_POINT_HERE = "You point here";
export const youPointAt = (place: string): string => `You point at ${place}`;
/** The one line that says a Point did not go (it came within a moment of the last one, or the table is not connected). */
export const POINT_NOT_SENT = "The Point did not go. Wait a moment, then try again.";
export const OPEN_PILE = "Open the pile";
export const PREPARE_DEFEND = "Defend the next attack";
export const PREPARE_COMMIT = "Commit to the quest";
export const PREPARE_COMMIT_OFF = "Do not commit this character";
/** The dock's quiet note while the player waits: what a long press does (a right click or a long press on a computer). */
export const holdHint = (computer: boolean): string => `${computer ? "Right-click or hold" : "Hold"} a card, pile, area or threat dial to point at it. ${computer ? "Right-click or hold" : "Hold"} your own character to prepare an answer.`;
export const PREPARE_CLEAR = "Clear the prepared answer";

/** The fixed phrases on a card, as the online protocol lists them (`CARD_PHRASES`, src/campaign/online/protocol/phrases.ts; src/screens/online/signals/phrases-match.test.ts holds the lists equal), and the two of an enemy only. */
export const CARD_PHRASE_IDS = ["takeEnemy", "canDefend", "needHelp", "leaveIt"] as const;
export type CardPhrase = (typeof CARD_PHRASE_IDS)[number];
export const ENEMY_PHRASE_IDS: readonly CardPhrase[] = ["takeEnemy", "canDefend"];

/** The words of each fixed phrase on a card: the room holds the id, the app says the words. The card menu's row and the chip on the card say the same words. */
export const CARD_PHRASE_WORDS: Readonly<Record<CardPhrase, string>> = {
  takeEnemy: "I take this enemy",
  canDefend: "I can defend this",
  needHelp: "I need help here",
  leaveIt: "Leave this one",
};
/** The chip of a phrase the other player said on a card: "Sam: I can defend this". */
export const phraseMark = (name: string, say: CardPhrase): string => `${name}: ${CARD_PHRASE_WORDS[say]}`;
/** The chip of this player's own phrase, for the moment it shows on their table. */
export const youSay = (say: CardPhrase): string => `You: ${CARD_PHRASE_WORDS[say]}`;
/** What a screen reader hears when the other player says a phrase on a card. */
export const saysAtCard = (name: string, say: CardPhrase, title: string): string => `${name} says on ${title}: ${CARD_PHRASE_WORDS[say]}`;

/** The words of each row of the card menu; a screen reader's actions on a card use the same words. */
export const ROW_WORDS = { view: VIEW_CARD, point: POINT_AT_CARD, defend: PREPARE_DEFEND, commit: PREPARE_COMMIT, uncommit: PREPARE_COMMIT_OFF, clear: PREPARE_CLEAR, openPile: OPEN_PILE, ...CARD_PHRASE_WORDS } as const;

/** The mark on the card a prepared answer names. */
export const PREPARED_MARK = "Prepared";
/** The dock's note while an answer is prepared: what it is, and when it goes. */
export const preparedNote = (what: string): string => `Prepared: ${what} It goes when you decide, if you still can.`;
/** What a prepared defender says; `name` is the card's name. */
export const defendsWhat = (name: string): string => `${name} defends the next attack.`;
/** What a prepared commit says; `names` are the characters' names. */
export const commitsWhat = (names: readonly string[]): string => `${names.join(", ")} ${names.length === 1 ? "commits" : "commit"} to the quest.`;

/** The line shown when a prepared answer went without being sent. */
export const PREPARED_DROPPED = {
  illegal: "Your prepared answer is no longer possible, so the app did not send it.",
  round: "The round moved on, so your prepared answer is gone.",
  over: "The game is over, so your prepared answer is gone.",
  undo: "Undo cleared your prepared answer.",
} as const;
export type PreparedDropped = keyof typeof PREPARED_DROPPED;

/** The screen reader's line for a mark of the other player. */
export const markSpeech = (label: string): string => label;
