// The progressions a player keeps (docs/brief.md, Progression): the settings row `progression` and the changes the screens make to it.
// A progression holds the choices made when it began; what has been won is read from the run records (judge.ts), never saved here. Pure and immutable.
import { z } from "zod";

import type { ProgressionPath } from "./schema.ts";

/** The longest name a progression keeps: the same cut as a collection's or a deck list's (src/screens/collection/collections.ts, NAME_MAX). */
export const PROGRESSION_NAME_MAX = 40;

/** The name a first progression takes; the next ones add their number ("Progression 2"). */
export const PROGRESSION_NAME = "Progression";

/**
 * How the player cards of a cycle join the pool (docs/brief.md, Progression): each pack at its own step, or the packs of the whole cycle at the first step of it.
 * Chosen when the progression begins and never changed after.
 */
const CARDS_OPEN = ["pack", "cycle"] as const;
export type CardsOpen = (typeof CARDS_OPEN)[number];

export type Progression = {
  id: string;
  name: string;
  // The id of the path it follows (data/progression.json).
  path: string;
  // Whether it has the Saga Expansions: their steps and their packs.
  sagas: boolean;
  // How the player cards of a cycle open. A row saved before the choice has none and reads as "pack".
  cards: CardsOpen;
  // The step it began at: every step before it reads as skipped.
  start: string;
  // The optional steps the player skipped.
  skipped: readonly string[];
  // The id of its deck list (src/screens/deck/deck-lists.ts).
  deckList: string;
  // When the player archived it (ms); absent while it is on the Campaigns hub.
  archivedAt?: number;
};

const itemSchema = z.object({ id: z.string().min(1), name: z.string(), path: z.string().min(1), sagas: z.boolean(), cards: z.enum(CARDS_OPEN).default("pack"), start: z.string().min(1), skipped: z.array(z.string()), deckList: z.string(), archivedAt: z.number().optional().catch(undefined) });
const rowSchema = z.object({ progressions: z.array(z.unknown()) });

/** A name as the player typed it, trimmed and cut to the limit; null when nothing is left. */
export function cleanProgressionName(name: string): string | null {
  const trimmed = name.trim().replace(/\s+/g, " ").slice(0, PROGRESSION_NAME_MAX).trim();
  return trimmed.length > 0 ? trimmed : null;
}

const archivedMark = (at: number | undefined): { archivedAt?: number } => (at === undefined ? {} : { archivedAt: at });

/** The saved row: each progression it can read, a duplicate id once, a blank name as "Progression". Each item is read on its own: one a build cannot read (a row from a newer build) is left out and does not take the others with it. */
export function parseProgressions(value: unknown): readonly Progression[] {
  const parsed = rowSchema.safeParse(value);
  if (!parsed.success) return [];
  const seen = new Set<string>();
  return parsed.data.progressions.flatMap((raw) => {
    const read = itemSchema.safeParse(raw);
    if (!read.success) return [];
    const item = read.data;
    if (seen.has(item.id)) return [];
    seen.add(item.id);
    return [{ id: item.id, name: cleanProgressionName(item.name) ?? PROGRESSION_NAME, path: item.path, sagas: item.sagas, cards: item.cards, start: item.start, skipped: [...new Set(item.skipped)], deckList: item.deckList, ...archivedMark(item.archivedAt) }];
  });
}

/** The row to save. */
export function progressionsRow(list: readonly Progression[]): { progressions: { id: string; name: string; path: string; sagas: boolean; cards: CardsOpen; start: string; skipped: string[]; deckList: string; archivedAt?: number }[] } {
  return { progressions: list.map((item) => ({ id: item.id, name: item.name, path: item.path, sagas: item.sagas, cards: item.cards, start: item.start, skipped: [...item.skipped], deckList: item.deckList, ...archivedMark(item.archivedAt) })) };
}

/** The name a new progression takes: "Progression", else "Progression 2" and so on, the first not in use. */
export function nextProgressionName(list: readonly Progression[]): string {
  const taken = new Set(list.map((item) => item.name));
  for (let n = 1; ; n += 1) {
    const name = n === 1 ? PROGRESSION_NAME : `${PROGRESSION_NAME} ${n}`;
    if (!taken.has(name)) return name;
  }
}

/** What a new progression is made of: the caller makes both ids (src/screens/collection/collections.ts, newId) and has made the deck list. `start` names a step of the path; the first step when absent. `cards` is "pack" when absent. */
export type NewProgression = { id: string; path: ProgressionPath; sagas: boolean; cards?: CardsOpen; start?: string; deckList: string };

/** The list with a new progression at its end. A start the path does not hold is the first step; an id already in use leaves the list as it was. */
export function addProgression(list: readonly Progression[], input: NewProgression): readonly Progression[] {
  if (list.some((item) => item.id === input.id)) return list;
  const first = input.path.steps[0]?.id ?? "";
  const start = input.start !== undefined && input.path.steps.some((step) => step.id === input.start) ? input.start : first;
  return [...list, { id: input.id, name: nextProgressionName(list), path: input.path.id, sagas: input.sagas, cards: input.cards ?? "pack", start, skipped: [], deckList: input.deckList }];
}

/** The list with this progression renamed; a name with nothing in it leaves it as it was. */
export function renameProgression(list: readonly Progression[], id: string, name: string): readonly Progression[] {
  const clean = cleanProgressionName(name);
  if (clean === null || !list.some((item) => item.id === id)) return list;
  return list.map((item) => (item.id === id ? { ...item, name: clean } : item));
}

/** The list without this progression. Its decks and its run records stay (the runs keep their tag, which no progression reads). */
export function removeProgression(list: readonly Progression[], id: string): readonly Progression[] {
  return list.some((item) => item.id === id) ? list.filter((item) => item.id !== id) : list;
}

/** The list with this progression archived at `now`: it leaves the Campaigns hub and waits in History. All else of it stays, so its Release order, decks and open game work as before. One already archived leaves the list as it was. */
export function archiveProgression(list: readonly Progression[], id: string, now: number): readonly Progression[] {
  if (!list.some((item) => item.id === id && !isArchived(item))) return list;
  return list.map((item) => (item.id === id ? { ...item, archivedAt: now } : item));
}

/** The list with this progression back on the hub; one that is not archived leaves the list as it was. */
export function restoreProgression(list: readonly Progression[], id: string): readonly Progression[] {
  if (!list.some((item) => item.id === id && isArchived(item))) return list;
  return list.map((item) => {
    if (item.id !== id) return item;
    const { archivedAt: _archivedAt, ...rest } = item;
    return rest;
  });
}

/** Whether the player archived this progression: the hub leaves it out and History lists it under Archived. */
export function isArchived(progression: Pick<Progression, "archivedAt">): boolean {
  return progression.archivedAt !== undefined;
}

/** The progression with this id. */
export function progressionOf(list: readonly Progression[], id: string): Progression | undefined {
  return list.find((item) => item.id === id);
}

/** The list with an optional step skipped, or, with `skip` false, not skipped any more. Only an optional step of the path, at or after the progression's start, can be skipped; any other step leaves the list as it was. */
export function skipStep(list: readonly Progression[], path: ProgressionPath, id: string, step: string, skip: boolean): readonly Progression[] {
  const found = list.find((item) => item.id === id);
  const at = path.steps.findIndex((one) => one.id === step);
  const start = found ? path.steps.findIndex((one) => one.id === found.start) : -1;
  const stepRow = path.steps[at];
  if (!found || !stepRow || !stepRow.optional || at < Math.max(start, 0)) return list;
  if (skip === found.skipped.includes(step)) return list;
  const skipped = skip ? [...found.skipped, step] : found.skipped.filter((one) => one !== step);
  return list.map((item) => (item.id === id ? { ...item, skipped } : item));
}
