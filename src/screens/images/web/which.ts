// Which pictures the web app's queue may fetch (docs/architecture.md, Web app, Pictures): the setting Which pictures (state.ts) against each picture's origin (files.ts). Pure, so which.test.ts runs it.
// Official fetches no fan-made picture. Both fetches both kinds. Fan-made fetches the fan-made pictures and, of the official ones, only those a fan-made scenario deals or a kept deck uses (`shared`).
// The Collection plays no part: a fan-made set that is off there still downloads (user instruction, 2026-12-14). What is already on the device is never touched here: only a Remove deletes.
import { isFileKey } from "./files";
import type { Which } from "./state";

export type Allow = {
  which: Which;
  /** The publisher id of a picture key, null on an official picture. */
  originOf: (key: string) => string | null;
  /** The official keys a fan-made scenario deals, and the keys of the kept decks. */
  shared: ReadonlySet<string>;
};

/** The setting as every reader takes it: while the build lists no fan-made picture, the setting is Official, whatever was saved (a saved Fan-made would hide every official Download). */
export const whichOf = (saved: Which, listsFanMade: boolean): Which => (listsFanMade ? saved : "official");

/** Whether the queue may fetch this key. The setting is about card pictures only: music, a booklet and every other file pass in any mode. */
export function allows(key: string, plan: Allow): boolean {
  if (isFileKey(key)) return true;
  if (plan.originOf(key) !== null) return plan.which !== "official";
  return plan.which !== "fan-made" || plan.shared.has(key);
}

/** The keys the queue may fetch, in their order. */
export const permittedKeys = (keys: readonly string[], plan: Allow): string[] => keys.filter((key) => allows(key, plan));

/** Whether the setting takes a campaign's pictures of this origin by itself (Download everything, As I play): a fan-made one unless it is Official, an official one unless it is Fan-made. */
export const settingTakes = (origin: string | null, which: Which): boolean => (origin === null ? which !== "fan-made" : which !== "official");

/**
 * Whether a campaign's Download is offered: a fan-made campaign always (under Official, its Download first turns Which pictures to Both: controller.ts, `startGroup`); an official one unless the
 * setting is Fan-made, which fetches no official campaign (the official cards a fan-made scenario uses come with that scenario).
 */
export function groupOffered(origin: string | null, which: Which): boolean {
  return origin !== null || which !== "fan-made";
}

/** The setting a Download of a group of this origin needs: a fan-made group under Official needs Both, so the tap is what lets its pictures through; else the setting stays. */
export const whichForDownload = (origin: string | null, which: Which): Which => (origin !== null && which === "official" ? "both" : which);
