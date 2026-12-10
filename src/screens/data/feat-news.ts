// What the screens read about feats earned: the feats a run has just earned (the Resolution and the standalone outcome tell them, once, at the end of a game) and whether the first award
// is waiting to be told (one line that names the Feats screen, with no count). It is memory only: the earned feats are rows (feat-store.ts) and nothing here is saved. A store a
// screen reads with `useSyncExternalStore`; the line's words are here and nowhere else (docs/brief.md, Feats).
import { showToast } from "../kit/toast";

/** The `settings` key of the mark that says the first award ran (feat-store.ts); a restore keeps the device's own (settings/web/backup-db.ts). */
export const FIRST_AWARD_MARK = "feats-first-award";

/** The one line the first award tells. It names the screen and counts nothing. */
export const FIRST_AWARD_LINE = "Feats you have already earned are on the Feats screen.";

export type FeatNews = {
  // The feats earned by the game that wrote each run (run id to feat ids, in the catalogue's order), until the screen has told them.
  byRun: ReadonlyMap<string, readonly string[]>;
  // The first award earned feats on this device and has not been told yet.
  firstAward: boolean;
  // The runs whose play facts have landed and been judged: a screen reads the progress of a game then.
  landed: ReadonlySet<string>;
};

const EMPTY: FeatNews = { byRun: new Map(), firstAward: false, landed: new Set() };
let news: FeatNews = EMPTY;
const listeners = new Set<() => void>();

function publish(next: FeatNews): void {
  news = next;
  for (const listener of listeners) listener();
}

export const getFeatNews = (): FeatNews => news;

export function subscribeFeatNews(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const NONE: readonly string[] = [];

/** The feats the run's game earned and no screen has told yet. One stable array while nothing changes, so a screen can read it with `useSyncExternalStore`. */
export function newFeatsOf(runId: string): readonly string[] {
  return news.byRun.get(runId) ?? NONE;
}

// The runs whose group has played its haptic and announcement: once for a game's telling, not again on a re-render or a return to the screen. An Undo takes the game back and forgets the run, so the
// next end of that game is a new telling with its own haptic. Only the latest few are kept, so the set never grows without bound.
const TOLD_KEPT = 32;
const told = new Set<string>();

/** True the first time it is asked for a run since the run's news was last forgotten: the group plays its one haptic and says its one line then. */
export function firstTelling(runId: string): boolean {
  if (told.has(runId)) return false;
  told.add(runId);
  for (const old of told) {
    if (told.size <= TOLD_KEPT) break;
    told.delete(old);
  }
  return true;
}

/** Adds feats earned by the run's game (a second pass for the same run adds to the first). */
export function announceFeats(runId: string, ids: readonly string[]): void {
  if (ids.length === 0) return;
  const held = news.byRun.get(runId) ?? [];
  publish({ ...news, byRun: new Map(news.byRun).set(runId, [...held, ...ids.filter((id) => !held.includes(id))]) });
}

/** Drops what a run's game earned and that its facts landed: an Undo took the game back. */
export function forgetFeatNews(runId: string): void {
  told.delete(runId);
  if (!news.byRun.has(runId) && !news.landed.has(runId)) return;
  const byRun = new Map(news.byRun);
  byRun.delete(runId);
  const landed = new Set(news.landed);
  landed.delete(runId);
  publish({ ...news, byRun, landed });
}

/** The play facts of the run's game have landed and the judge has run on them: a screen can read what the game moved. */
export function markLanded(runId: string): void {
  if (news.landed.has(runId)) return;
  publish({ ...news, landed: new Set(news.landed).add(runId) });
}

/** The first award earned feats and none is told yet. */
export function setFirstAward(pending: boolean): void {
  if (news.firstAward !== pending) publish({ ...news, firstAward: pending });
}

/** Tells the first award as one toast, once: false when none is waiting. The screen that calls it has checked the Feats setting. */
export function tellFirstAward(): boolean {
  if (!news.firstAward) return false;
  setFirstAward(false);
  showToast(FIRST_AWARD_LINE);
  return true;
}
