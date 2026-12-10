// user.db `feats`: the feats the judge (src/campaign/feats/judge.ts) says the device's runs and campaign logs earn, one row each, the time it was written and the run that earned it
// (docs/architecture.md, Persistence, Feats). A row is only added: `awardFeats` inserts what the judge earned that has no row, and the one deletion is an Undo that takes a run back (`deleteFeatsOf`).
// The write never reads the Feats setting: feats are recorded On, Quiet and Off. The judge runs after a run is written (queueFeatAward, in the run's own queue: pending-runs.ts) and again when the
// run's play facts land (session/play-facts.ts), so a feat of those facts is earned when they are known. The first launch with this build judges what is already on the device (`firstAward`).
import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { FEATS } from "../../campaign/feats/catalogue";
import { judge } from "../../campaign/feats/judge";
import type { HeroInfo, HeroReader } from "../../campaign/feats/run-checks";
import type { World } from "../../campaign/world";
import { cards } from "../../catalog/schema";
import { traitTokens } from "../../catalog/deck-save";
import { announceFeats, setFirstAward } from "./feat-news";
import { queueRun } from "./pending-runs";
import { knownSaves, listRunRows } from "./run-store";
import { feats, settings } from "./user-schema";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

const FIRST_AWARD_KEY = "feats-first-award";

/** The hero reader of a world: the printed name, sphere and traits of every catalog row the world holds. */
export function heroOfWorld(world: Pick<World, "deckFacts">): HeroReader {
  return (code) => {
    const facts = world.deckFacts?.get(code);
    return facts ? { name: facts.name, sphere: facts.sphereCode, traits: traitTokens(facts.traits) } : undefined;
  };
}

// The catalog's reader keeps what it read: a hero is looked up once for a catalog.
const READ = new WeakMap<object, Map<string, HeroInfo | null>>();

/** The hero reader of the catalog database, for the launch pass that has no world. It reads the codes it is asked for, once each. */
export function heroOfCatalog<TCat>(catalog: BaseSQLiteDatabase<"sync", TCat>, codes: Iterable<string>): HeroReader {
  let known = READ.get(catalog);
  if (!known) READ.set(catalog, (known = new Map()));
  const held = known;
  const wanted = [...new Set(codes)].filter((code) => !held.has(code));
  if (wanted.length > 0) {
    const rows = catalog.select({ code: cards.code, name: cards.name, sphere: cards.sphereCode, traits: cards.traits }).from(cards).where(inArray(cards.code, wanted)).all();
    for (const row of rows) held.set(row.code, { name: row.name, sphere: row.sphere, traits: traitTokens(row.traits) });
    for (const code of wanted) if (!held.has(code)) held.set(code, null);
  }
  return (code) => held.get(code) ?? undefined;
}

/** The ids of the feats the device holds, with the time each was written and the run that earned it. */
export function listFeats<TRun>(user: UserDb<TRun>): { id: string; earnedAt: number; runId: string | null }[] {
  return user.select().from(feats).orderBy(asc(sql`rowid`)).all();
}

/**
 * Judges every run and campaign log on the device and writes a row for each feat earned that has none, at `now`. Returns the ids it added, in the catalogue's order. The new feats of the game of
 * `runId` are announced for the screens (feat-news.ts); the first award passes none. A feat already held is left as it is, so a pass never moves a date or a run.
 */
export function awardFeats<TRun>(user: UserDb<TRun>, hero: HeroReader, runId: string | null = null, now: number = Date.now()): string[] {
  const judgement = judge(FEATS, { runs: listRunRows(user), saves: knownSaves(user).map(({ id, campaignId, log }) => ({ saveId: id, campaignId, log })), hero });
  const held = new Set(user.select({ id: feats.id }).from(feats).all().map((row) => row.id));
  const fresh = judgement.earned.filter((one) => !held.has(one.id));
  if (fresh.length === 0) return [];
  user.transaction((tx) => {
    for (const one of fresh) tx.insert(feats).values({ id: one.id, earnedAt: now, runId: one.runId }).onConflictDoNothing().run();
  });
  const added = fresh.map((one) => one.id);
  if (runId != null) announceFeats(runId, added);
  return added;
}

/** Awards after a run is written, in the run's own queue: it runs when the run's other deferred work does (a read of the runs, the app leaving the foreground). A pass that throws is a record's failure and stops nothing. */
export function queueFeatAward<TRun>(user: UserDb<TRun>, hero: HeroReader, runId: string): void {
  queueRun(() => {
    awardFeats(user, hero, runId);
  });
}

/** The ids of the feats whose row names this run: what the game of the run earned. */
export function featsOfRun<TRun>(user: UserDb<TRun>, runId: string): string[] {
  return user.select({ id: feats.id }).from(feats).where(and(eq(feats.runId, runId), isNotNull(feats.runId))).all().map((row) => row.id);
}

/**
 * The first launch with this build (a `settings` mark records it): judges the runs and logs already on the device and writes what they earn, with no notice for each. The rows and the mark go in
 * together. What it earned is told once, as one line (feat-news.ts, `tellFirstAward`). Returns how many rows it wrote, or null when it already ran.
 */
export function firstAward<TRun>(user: UserDb<TRun>, hero: HeroReader, now: number = Date.now()): number | null {
  if (user.select({ key: settings.key }).from(settings).where(eq(settings.key, FIRST_AWARD_KEY)).get()) return null;
  const added = awardFeats(user, hero, null, now);
  user.insert(settings).values({ key: FIRST_AWARD_KEY, value: true }).onConflictDoNothing().run();
  if (added.length > 0) setFirstAward(true);
  return added.length;
}

/** The launch pass: the first award, with the heroes read from the catalog. A failure is logged and tried again at the next launch (the mark is not written). */
export function awardAtLaunch<TCat, TRun>(user: UserDb<TRun>, catalog: BaseSQLiteDatabase<"sync", TCat>): void {
  try {
    if (user.select({ key: settings.key }).from(settings).where(eq(settings.key, FIRST_AWARD_KEY)).get()) return;
    const codes = listRunRows(user).flatMap((run) => run.heroes.flat());
    firstAward(user, heroOfCatalog(catalog, codes));
  } catch (error: unknown) {
    console.warn(`Feats were not awarded (${error instanceof Error ? error.message : "unknown error"}); it is tried again at the next launch`);
  }
}
