// The words of the waiting room's count, fellowship panel and deck row (docs/design-system.md, Online play). Plain functions of their inputs, so a test reads each one. The seat tiles' and the bar's other words are in `../words.ts`.

import { wordsNow, type Words } from "../../../ui/words";

/** What the room waits for, as the one line above the waiting room's button: said to the seat that reads it (null: nothing, or a spectator). `seconds` is the count's seconds left while the room counts. */
export function lobbyLine(
  lobby: { wait: "seat" | "decks" | "cards" | "ready" | null; mine: 0 | 1 | null; problem: string | null; seats: readonly [{ name: string; hasDeck: boolean; ready: boolean } | null, { name: string; hasDeck: boolean; ready: boolean } | null] },
  seconds: number | null = null, w: Words = wordsNow(),
): string | null {
  const own = lobby.mine === null ? null : lobby.seats[lobby.mine];
  if (lobby.mine === null || !own) return null;
  if (lobby.wait === null) return seconds === null ? w.onWaBothReady : dealsIn(seconds, w);
  const other = lobby.seats[lobby.mine === 0 ? 1 : 0];
  // The free seat says it already.
  if (lobby.wait === "seat") return null;
  if (lobby.wait === "cards") return lobby.problem;
  if (lobby.mine === 0 && lobby.wait === "decks") return w.onWaBothNeedDeck;
  if (!own.hasDeck || !own.ready) return lobby.mine === 0 ? w.onWaBothNeedReady : w.onWaPickAndReady;
  return other ? w.onWaWaitingReady({ name: other.name }) : null;
}
/** The count's line while the room counts down to the deal. */
export const dealsIn = (seconds: number, w: Words = wordsNow()): string => w.onWaDealsIn({ seconds });
export const threatsValue = (first: number, second: number, w: Words = wordsNow()): string => w.onWaThreatsValue({ first, second });
/** A sphere's chip: its name and the number of heroes of it in both decks ("Leadership 1"). */
export const sphereChip = (sphere: string, count: number, w: Words = wordsNow()): string => w.onWaSphereChip({ sphere, count });
/** The sentence under the unique cards: which cards, and the rule that a table follows. */
export function uniqueSentence(names: readonly string[], w: Words = wordsNow()): string {
  const list = names.length <= 2 ? names.join(w.onWaAnd) : `${names.slice(0, -1).join(", ")}${w.onWaAnd}${names[names.length - 1]}`;
  return w.onWaUniqueSentence({ list, one: names.length === 1 });
}
/** A screen reader's line for the whole panel. */
export const fellowshipSpoken = (parts: readonly string[]): string => parts.filter((part) => part !== "").join(". ");
export const changeDeckLabel = (deck: string, w: Words = wordsNow()): string => w.onWaChangeDeckLabel({ deck });
/** The deck row's second line: the spheres of its heroes and the cards in the deck ("Spirit · Leadership · Tactics · 50 cards"). */
export function deckLine(spheres: readonly string[], cards: number, w: Words = wordsNow()): string {
  const names = spheres.map((sphere) => `${sphere[0]!.toUpperCase()}${sphere.slice(1)}`);
  return [...names, w.onWaCardCount({ cards })].join(" · ");
}
/** A seat tile's second line: "You · Host". */
/** A seat's marks (You, Host) on one line. */
export const joinMarks = (marks: readonly string[]): string => marks.join(" · ");
