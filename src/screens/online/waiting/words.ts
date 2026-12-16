// The words of the waiting room's count, fellowship panel and deck row (docs/design-system.md, Online play). Plain functions of their inputs, so a test reads each one. The seat tiles' and the bar's other words are in `../words.ts`.

/** What the room waits for, as the one line above the waiting room's button: said to the seat that reads it (null: nothing, or a spectator). `seconds` is the count's seconds left while the room counts. */
export function lobbyLine(
  lobby: { wait: "seat" | "decks" | "cards" | "ready" | null; mine: 0 | 1 | null; problem: string | null; seats: readonly [{ name: string; hasDeck: boolean; ready: boolean } | null, { name: string; hasDeck: boolean; ready: boolean } | null] },
  seconds: number | null = null,
): string | null {
  const own = lobby.mine === null ? null : lobby.seats[lobby.mine];
  if (lobby.mine === null || !own) return null;
  if (lobby.wait === null) return seconds === null ? BOTH_READY : dealsIn(seconds);
  const other = lobby.seats[lobby.mine === 0 ? 1 : 0];
  // The free seat says it already.
  if (lobby.wait === "seat") return null;
  if (lobby.wait === "cards") return lobby.problem;
  if (lobby.mine === 0 && lobby.wait === "decks") return BOTH_NEED_DECK;
  if (!own.hasDeck || !own.ready) return lobby.mine === 0 ? BOTH_NEED_READY : PICK_AND_READY;
  return other ? `Waiting for ${other.name} to be ready.` : null;
}

export const BOTH_READY = "Both players are ready.";
export const BOTH_NEED_DECK = "Both players need a deck.";
export const BOTH_NEED_READY = "Both players need to be ready.";
export const PICK_AND_READY = "Pick a deck, then tap I'm ready.";
/** The count's line while the room counts down to the deal. */
export const dealsIn = (seconds: number): string => `The table deals in ${seconds} ${seconds === 1 ? "second" : "seconds"}.`;

export const FELLOWSHIP_TITLE = "Your fellowship";
export const THREAT_ROW = "Starting threat";
export const HEROES_BOTH_ROW = "Heroes that both decks hold";
export const UNIQUE_BOTH_ROW = "Unique cards that both decks hold";
export const NONE_WORD = "None";
export const threatsValue = (first: number, second: number): string => `${first} and ${second}`;
/** A sphere's chip: its name and the number of heroes of it in both decks ("Leadership 1"). */
export const sphereChip = (sphere: string, count: number): string => `${sphere[0]!.toUpperCase()}${sphere.slice(1)} ${count}`;
/** The sentence under the unique cards: which cards, and the rule that a table follows. */
export function uniqueSentence(names: readonly string[]): string {
  const list = names.length <= 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${list} ${names.length === 1 ? "is" : "are"} in both decks. Only one copy of each can be in play.`;
}
/** A screen reader's line for the whole panel. */
export const fellowshipSpoken = (parts: readonly string[]): string => parts.filter((part) => part !== "").join(". ");

export const CHANGE_DECK = "Change";
export const changeDeckLabel = (deck: string): string => `Change the deck, now ${deck}`;
/** The deck row's second line: the spheres of its heroes and the cards in the deck ("Spirit · Leadership · Tactics · 50 cards"). */
export function deckLine(spheres: readonly string[], cards: number): string {
  const names = spheres.map((sphere) => `${sphere[0]!.toUpperCase()}${sphere.slice(1)}`);
  return [...names, `${cards} ${cards === 1 ? "card" : "cards"}`].join(" · ");
}
/** A seat tile's second line: "You · Host". */
export const joinMarks = (marks: readonly string[]): string => marks.join(" · ");
