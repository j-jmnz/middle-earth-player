// What a briefing seat's folded header says (docs/design-system.md, Briefing): the picked deck's state in words, and whether the seat
// needs the player before the deal, in which case it opens whatever its stored fold. Pure, so a test reads it.
import { MIRROR_SCENARIO } from "../../campaign/alep-standalone/mirror-log";
import { wordsNow, type Words } from "../../ui/words";
import type { StarterSeed } from "../deck/starter-decks";

export type SeatStateInput = {
  seeded: StarterSeed;
  // The picked deck, or null; `heroes` are the heroes the seat plays from it (a campaign's hero swaps applied, src/campaign/heroes/hero-swaps.ts).
  deck: { id: string; heroes: readonly string[] } | null;
  fallen: readonly string[];
  // A hero's name by code, for the words about a fallen hero.
  nameOf: (code: string) => string;
  readiness: ReadonlyMap<string, { ready: boolean; text: string }>;
  // The deck's short line ("47 of 50 cards"), or null when it is whole.
  short: string | null;
  // The seat carries the Ring-bearer slot and none is picked.
  missingRingBearer: boolean;
};

export type SeatState = { text: string; attention: boolean };

/** A picked deck is ready when none of its heroes fell and its own readiness says so. */
export function pickedReady(input: Pick<SeatStateInput, "deck" | "fallen" | "readiness">): boolean {
  const { deck, fallen, readiness } = input;
  if (!deck) return false;
  if (fallen.some((code) => deck.heroes.includes(code))) return false;
  return readiness.get(deck.id)?.ready ?? false;
}

export function seatState(input: SeatStateInput, w: Words = wordsNow()): SeatState {
  const { seeded, deck, fallen, readiness, short, missingRingBearer, nameOf } = input;
  if (seeded === "pending") return { text: w.briefingLoading, attention: false };
  if (!deck) return { text: w.seatNoDeckYet, attention: true };
  // A picked deck whose hero fell in the campaign cannot be dealt until the seat chooses a hero in its place, whatever its readiness says; the picker words it the same way.
  const fell = deck.heroes.filter((code) => fallen.includes(code));
  if (fell.length > 0) return { text: fallenWords(fell.map(nameOf), w), attention: true };
  if (!pickedReady(input)) return { text: readiness.get(deck.id)?.text ?? w.seatNotReady, attention: true };
  if (missingRingBearer) return { text: w.seatNeedsRingBearer, attention: true };
  return { text: short ?? w.seatReady, attention: false };
}

/** What a seat or a deck in its list says while a hero it would play fell: "Háma fell: choose a new hero". */
export function fallenWords(names: readonly string[], w: Words = wordsNow()): string {
  return w.seatFellChoose({ names: names.join(", "), count: names.length });
}

/** Whether the seat's body shows: a seat that needs the player opens whatever it was folded to. */
export function seatFolded(stored: boolean, state: SeatState): boolean {
  return stored && !state.attention;
}

export type SeatRowInput = {
  /** The seat has a picked deck. */
  picked: boolean;
  /** The player asked for another deck for the seat (Change). */
  changing: boolean;
  /** The list of a seat with no deck was opened from its row. */
  listOpen: boolean;
  /** There is a saved deck to pick. */
  hasDecks: boolean;
  /** The stored fold of a picked deck's party. */
  stored: boolean;
  state: SeatState;
};

/**
 * A small phone's seat row (seat-row.tsx): whether its body is folded, and whether a tap on the row folds it. A seat with no deck keeps its list folded until the
 * row is tapped, or shows it at once where no deck is saved; a picked deck keeps its stored fold, and stays open while it is being changed or needs the player.
 */
export function seatRowFold({ picked, changing, listOpen, hasDecks, stored, state }: SeatRowInput): { folded: boolean; toggles: boolean } {
  if (!picked) return hasDecks ? { folded: !listOpen, toggles: true } : { folded: false, toggles: false };
  if (changing || state.attention) return { folded: false, toggles: false };
  return { folded: stored, toggles: true };
}

/** Whether a waiting room offers Master Burglar: both seats are seated and each one's app reads the deck's `masterBurglar` (`RoomView.burglar`, the `burglar=1` word; docs/architecture.md, Protocol). An older app refuses a deck that holds the field, so the table hides the control and sends none. */
export function burglarOffered(reads: readonly boolean[] | undefined, seats: number): boolean {
  return seats === 2 && reads?.length === 2 && reads.every(Boolean);
}

/** Whether a waiting room offers the Mirror log: both seats are seated and each one's app reads the deck's `mirrorLog` (`RoomView.mirror`, the `mirror=1` word; docs/architecture.md, Protocol). An older app refuses a deck that holds the field, so the table hides the control and sends none. */
export const mirrorOffered = burglarOffered;

/** Whether the standalone briefing shows the Mirror log: in a build with fan-made content, for The Mirror of Galadriel, and not at an Online table, whose waiting room checks that both apps read the field first (`mirrorOffered`). */
export const briefingMirrorOn = (fanMade: boolean, online: boolean, scenarioId: string): boolean => fanMade && !online && scenarioId === MIRROR_SCENARIO;

/** Master Burglar's control for a seat's picker: none in a build that shows no fan-made content (docs/design-system.md, Fan-made content), else the heroes it may go on, the hero picked and the setter. */
export function burglarChoice(shown: boolean, heroes: readonly string[], value: string | null | undefined, onChange: (hero: string | null) => void): { heroes: readonly string[]; value: string | null; onChange: (hero: string | null) => void } | undefined {
  return shown ? { heroes, value: value ?? null, onChange } : undefined;
}

/** Whether the standalone briefing shows Master Burglar and keeps a picked hero: not at an Online table, whose waiting room checks that both apps read the field first (`burglarOffered`) and so sends it. */
export const briefingBurglarOn = (fanMade: boolean, online: boolean): boolean => fanMade && !online;

/** The hero the seat's Master Burglar stays on: the picked hero while the seat still plays it, else null (a hero swap or another deck can take it out of the seat, 503071:A:2). */
export function keptBurglar(hero: string | null | undefined, heroes: readonly string[]): string | null {
  return hero != null && heroes.includes(hero) ? hero : null;
}
