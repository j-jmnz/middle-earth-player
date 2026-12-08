// The player's answer about the official pictures (docs/architecture.md, Official pictures on the phone and the desktop), kept in user.db (`settings`, key "officialPictures"). `download`: the app fetches the
// pictures the device lacks at each launch, so an update's new and changed pictures come by themselves. `later`: nothing is fetched until the player taps Download. No answer yet: the first-launch
// sheet asks (ask-sheet.tsx). The store is a module value like the update check's (src/ui/update/offer.ts); `bindOfficialPrefs` reads the row once and `answerOfficial` writes each change.
import { eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { createStore } from "zustand/vanilla";

import { settings, type StoredJson } from "../../data/user-schema";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export type OfficialAnswer = "download" | "later";
export type OfficialPrefs = { loaded: boolean; answer: OfficialAnswer | null };

const KEY = "officialPictures";

export const officialPrefs = createStore<OfficialPrefs>()(() => ({ loaded: false, answer: null }));

/** The answer a stored row holds; anything that is not one reads as no answer. */
export function parseAnswer(value: unknown): OfficialAnswer | null {
  const answer = (value as { answer?: unknown } | null)?.answer;
  return answer === "download" || answer === "later" ? answer : null;
}

let write: ((answer: OfficialAnswer) => void) | null = null;

/** Reads the stored answer into the store and keeps the database for later answers. Returns the answer read. */
export function bindOfficialPrefs<TRun>(user: Db<TRun>): OfficialAnswer | null {
  const row = user.select({ value: settings.value }).from(settings).where(eq(settings.key, KEY)).get();
  const answer = parseAnswer(row?.value ?? null);
  write = (next) => {
    const json = { answer: next } as StoredJson;
    user.insert(settings).values({ key: KEY, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } }).run();
  };
  officialPrefs.setState({ loaded: true, answer });
  return answer;
}

/** Keeps a new answer: in the store at once, and in user.db when it is bound. A failed write is warned of and the answer still holds for this launch. */
export function answerOfficial(answer: OfficialAnswer): void {
  if (officialPrefs.getState().answer === answer) return;
  officialPrefs.setState({ answer });
  try {
    write?.(answer);
  } catch (error: unknown) {
    console.warn(`The pictures answer was not saved (${error instanceof Error ? error.message : "unknown error"})`);
  }
}
