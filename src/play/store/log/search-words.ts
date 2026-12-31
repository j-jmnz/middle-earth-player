// Rules: rr.search (data/rules/entries.json).
//
// A search of a deck in words, for the last move's line and the Log (docs/design-system-table.md, Last move): how far it looked
// and what came of it. The names of the cards seen and taken are only for the seat that searched (`reads`); the others read
// the count.
import type { EngineStep } from "../../../rules/core/intents.ts";

import { listAnd, plural } from "../../words/list.ts";

type Search = Extract<EngineStep, { kind: "search" }>;

const TYPE_WORDS: Readonly<Record<string, string>> = { "player-side-quest": "side quest", "encounter-side-quest": "side quest" };

// An empty deck has no top cards to count.
const depth = (step: Search): string => (step.top == null || step.seen.length === 0 ? "the deck" : step.top === 1 ? "the top card" : `the top ${step.top} cards`);

/** "Searched the top 5 cards", named by its player in two-handed play ("Player 2 searched the deck"). */
export function searchTitle(step: Search, who: string | null): string {
  return who ? `${who} searched ${depth(step)}` : `Searched ${depth(step)}`;
}

// "No Eagle card", "No Rohan ally card"; "No matching card" where the filter holds more than a Trait and a type.
function nothing(step: Search): string {
  const wanted = step.wanted;
  if (!wanted) return "No matching card";
  const type = wanted.type ? (TYPE_WORDS[wanted.type] ?? wanted.type) : "";
  const last = wanted.traits.at(-1) ?? "";
  const traits = wanted.traits.length > 1 ? `${wanted.traits.slice(0, -1).join(", ")} or ${last}` : last;
  return ["No", traits, type, "card"].filter(Boolean).join(" ");
}

/** What came of the search: the cards taken, or found where each is chosen afterwards, or why there is none. `past`: the last move's line says "Took", the Log "Takes". */
export function searchResult(step: Search, past: boolean, card: (cardId: string) => string, reads: boolean): string {
  if (step.seen.length === 0) return "The deck is empty";
  if (!step.matched) return nothing(step);
  if (step.taken.length === 0) return "No card taken";
  const verb = step.offered ? (past ? "Found" : "Finds") : past ? "Took" : "Takes";
  return `${verb} ${reads ? listAnd(step.taken.map(card)) : plural(step.taken.length, "card")}`;
}

/** The Log's line: who searched how far, the top cards seen when this device may name them (a whole deck is never listed), and the result. */
export function searchLogLine(step: Search, who: string, many: boolean, card: (cardId: string) => string, reads: boolean): string {
  const seen = reads && step.top != null && step.seen.length > 0 ? `. Seen: ${listAnd(step.seen.map(card))}` : "";
  return `${who} ${many ? "search" : "searches"} ${depth(step)}${seen}. ${searchResult(step, false, card, reads)}`;
}

/** Whether a device may name the cards a search of `seat` saw: every seat's on one device; online the seat it plays (`searcher`; -1 for a spectator). */
export const mayRead = (seat: number, searcher: number | undefined): boolean => searcher == null || searcher === seat;

/** The seat whose searched cards this table may name (`mayRead`): the one it plays online, none for a spectator, every seat on one device. */
export function searcherOf({ mySeat, spectating }: { mySeat: number | null; spectating: boolean }): number | undefined {
  return spectating ? -1 : (mySeat ?? undefined);
}
