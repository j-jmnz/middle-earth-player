// Which pictures the web app's queue may fetch (docs/architecture.md, Web app, Pictures): the setting Which pictures (state.ts) against each picture's origin (files.ts). Pure, so which.test.ts runs it.
// Official fetches no fan-made picture. Both fetches both kinds. Fan-made fetches the fan-made pictures and, of the official ones, only those a fan-made scenario deals or a kept deck uses (`shared`).
// A publisher whose sets are off in the Collection (`on` lacks it) fetches nothing in any mode. What is already on the device is never touched here: only a Remove deletes.
import { isFileKey } from "./files";
import type { Which } from "./state";

export type Allow = {
  which: Which;
  /** The publisher id of a picture key, null on an official picture. */
  originOf: (key: string) => string | null;
  /** The publishers whose sets are on in the Collection. */
  on: ReadonlySet<string>;
  /** The official keys a fan-made scenario that is on deals, and the keys of the kept decks. */
  shared: ReadonlySet<string>;
};

/** The setting as every reader takes it: while the build lists no fan-made picture, the setting is Official, whatever was saved (a saved Fan-made would hide every official Download). */
export const whichOf = (saved: Which, listsFanMade: boolean): Which => (listsFanMade ? saved : "official");

/** Whether the queue may fetch this key. The setting is about card pictures only: music, a booklet and every other file pass in any mode. */
export function allows(key: string, plan: Allow): boolean {
  if (isFileKey(key)) return true;
  const origin = plan.originOf(key);
  if (origin !== null) return plan.which !== "official" && plan.on.has(origin);
  return plan.which !== "fan-made" || plan.shared.has(key);
}

/** The keys the queue may fetch, in their order. */
export const permittedKeys = (keys: readonly string[], plan: Allow): string[] => keys.filter((key) => allows(key, plan));

/**
 * Whether a campaign's Download is offered: a fan-made campaign when the setting takes fan-made pictures and its publisher's sets are on; an official one unless the setting is Fan-made, which
 * fetches no official campaign (the official cards a fan-made scenario uses come with that scenario).
 */
export function groupOffered(origin: string | null, which: Which, on: ReadonlySet<string>): boolean {
  return origin === null ? which !== "fan-made" : which !== "official" && on.has(origin);
}
