// user.db `feats`: the feats the judge (src/campaign/feats/judge.ts) says the device's runs and campaign logs earn, one row each, the time it was written and the run that earned it
// (docs/architecture.md, Persistence, Feats). A row is only added: `awardFeats` inserts what the judge earned that has no row, and the one deletion is an Undo that takes a run back (`deleteFeatsOf`).
// The write never reads the Feats setting: feats are recorded On, Quiet and Off. The judge runs after a run is written (queueFeatAward, in the run's own queue: pending-runs.ts) and again when the
// run's play facts land (session/play-facts.ts), so a feat of those facts is earned when they are known. The first launch with this build judges what is already on the device (`firstAward`).
import { and, asc, eq, inArray, isNotNull, like, notLike, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { PRINTED_LISTS, achievementsOf } from "../../campaign/achievements/catalogue";
import { judgePrinted, printedIdOf, printedKey, PRINTED_PREFIX } from "../../campaign/achievements/judge";
import { READINGS } from "../../campaign/achievements/readings";
import { FEATS } from "../../campaign/feats/catalogue";
import { judge, type CampaignSave, type PrintedLists } from "../../campaign/feats/judge";
import type { HeroInfo, HeroReader } from "../../campaign/feats/run-checks";
import type { World } from "../../campaign/world";
import { cards } from "../../catalog/schema";
import { traitTokens } from "../../catalog/deck-save";
import type { FeatsOption } from "../../ui/table-settings";
import { announceFeats, FIRST_AWARD_MARK, setFirstAward, tellFirstAward } from "./feat-news";
import type { CampaignLog } from "../../campaign/log";
import type { RunRecord } from "../../campaign/runs";
import { queueRun } from "./pending-runs";
import { knownSaves, listRunRows } from "./run-store";
import { feats, settings } from "./user-schema";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

const FIRST_AWARD_KEY = FIRST_AWARD_MARK;

/** A run a screen will write and the campaign log as that write will leave it (a win's scenario completed, its fallen heroes added); null for a standalone game, which has no log. */
export type PendingRun = { run: RunRecord; log: CampaignLog | null };

/** The saves as the judge reads them: the log, the id and the campaign. The pending run's save reads the log its write will leave. */
export function judgeSaves(saves: ReturnType<typeof knownSaves>, pending?: PendingRun | null): CampaignSave[] {
  return saves.map(({ id, campaignId, log }) => ({ saveId: id, campaignId, log: pending?.log && id === pending.run.refId ? pending.log : log }));
}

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
  return user.select().from(feats).where(notLike(feats.id, `${PRINTED_PREFIX}%`)).orderBy(asc(sql`rowid`)).all();
}

/** The printed achievements the device holds: the row's id (`printedKey`), the achievement it names, the time written and the run that earned it (null for a ticked line). */
export function listPrinted<TRun>(user: UserDb<TRun>): { key: string; id: string; earnedAt: number; runId: string | null }[] {
  return user
    .select()
    .from(feats)
    .where(like(feats.id, `${PRINTED_PREFIX}%`))
    .orderBy(asc(sql`rowid`))
    .all()
    .flatMap((row) => {
      const id = printedIdOf(row.id);
      return id == null ? [] : [{ key: row.id, id, earnedAt: row.earnedAt, runId: row.runId }];
    });
}

/** What Keeper of the Lists reads: each booklet's achievements and the ones the device holds (earned or ticked, in any save). */
export function printedLists<TRun>(user: UserDb<TRun>): PrintedLists {
  const rows = listPrinted(user);
  // A campaign test is one row for each save: the list is complete when its earliest row is written.
  const by = new Map<string, { earnedAt: number; runId: string | null }>();
  for (const row of rows) {
    const known = by.get(row.id);
    if (!known || row.earnedAt < known.earnedAt) by.set(row.id, { earnedAt: row.earnedAt, runId: row.runId });
  }
  return { lists: PRINTED_LISTS.map((list) => ({ id: list.id, achievements: achievementsOf(list.id).map((one) => one.id) })), earned: new Set(by.keys()), by };
}

/**
 * Ticks or unticks a line the app cannot decide (`READINGS`, kind `hand`), as the player does on paper. A ticked line is a row with no run, so an Undo never takes it back; only the player's untick does. A
 * line the app decides itself is refused. Judges the feats again, since Keeper of the Lists reads the ticks. Returns false when the line is not one to tick.
 */
export function setPrintedTick<TRun>(user: UserDb<TRun>, hero: HeroReader, id: string, on: boolean, now: number = Date.now()): boolean {
  if (READINGS[id]?.kind !== "hand") return false;
  if (on) user.insert(feats).values({ id: printedKey(id), earnedAt: now, runId: null }).onConflictDoNothing().run();
  else user.delete(feats).where(eq(feats.id, printedKey(id))).run();
  awardFeats(user, hero, null, now);
  return true;
}

// Judges the printed achievements and writes a row for each earned that has none. A row is only added here.
function awardPrinted<TRun>(user: UserDb<TRun>, hero: HeroReader, runs: ReturnType<typeof listRunRows>, saves: ReturnType<typeof knownSaves>, now: number): void {
  const earned = judgePrinted({ runs, saves: judgeSaves(saves), hero });
  if (earned.length === 0) return;
  const held = new Set(user.select({ id: feats.id }).from(feats).where(like(feats.id, `${PRINTED_PREFIX}%`)).all().map((row) => row.id));
  const fresh = earned.filter((one) => !held.has(one.key));
  if (fresh.length === 0) return;
  user.transaction((tx) => {
    for (const one of fresh) tx.insert(feats).values({ id: one.key, earnedAt: now, runId: one.runId }).onConflictDoNothing().run();
  });
}

/**
 * Judges every run and campaign log on the device and writes a row for each feat earned that has none, at `now`. Returns the ids it added, in the catalogue's order. The new feats of the game of
 * `runId` are announced for the screens (feat-news.ts); the first award passes none. A feat already held is left as it is, so a pass never moves a date or a run.
 */
export function awardFeats<TRun>(user: UserDb<TRun>, hero: HeroReader, runId: string | null = null, now: number = Date.now()): string[] {
  const runs = listRunRows(user);
  const saves = knownSaves(user);
  awardPrinted(user, hero, runs, saves, now);
  const judgement = judge(FEATS, { runs, saves: judgeSaves(saves), hero, printed: printedLists(user) });
  const held = new Set(user.select({ id: feats.id }).from(feats).where(notLike(feats.id, `${PRINTED_PREFIX}%`)).all().map((row) => row.id));
  const fresh = judgement.earned.filter((one) => !held.has(one.id));
  if (fresh.length === 0) return [];
  user.transaction((tx) => {
    for (const one of fresh) tx.insert(feats).values({ id: one.id, earnedAt: now, runId: one.runId }).onConflictDoNothing().run();
  });
  const added = fresh.map((one) => one.id);
  if (runId != null) announceFeats(runId, added);
  return added;
}

/**
 * The feats a run would earn if it were written now, with the campaign log as that write leaves it, announced for the run's screen and written nowhere. A win's run is written when the player confirms or leaves its result screen, so the screen
 * judges the run it will write (`campaignRunOf`, `standaloneRunOf`) as soon as its play facts are known and tells those. The rows come when the run is written (`awardFeats`), the same feats from the same
 * run. A run already written is that pass's, and nothing is announced here. Returns the ids announced.
 */
export function previewFeats<TRun>(user: UserDb<TRun>, hero: HeroReader, pending: PendingRun): string[] {
  const { run } = pending;
  const written = listRunRows(user);
  if (written.some((one) => one.id === run.id)) return [];
  const judgement = judge(FEATS, { runs: [...written, run], saves: judgeSaves(knownSaves(user), pending), hero, printed: printedLists(user) });
  const held = new Set(listFeats(user).map((row) => row.id));
  const fresh = judgement.earned.filter((one) => !held.has(one.id)).map((one) => one.id);
  announceFeats(run.id, fresh);
  return fresh;
}

/** Awards after a run is written, in the run's own queue: it runs when the run's other deferred work does (a read of the runs, the app leaving the foreground). A pass that throws is a record's failure and stops nothing. */
export function queueFeatAward<TRun>(user: UserDb<TRun>, hero: HeroReader, runId: string): void {
  queueRun(() => {
    awardFeats(user, hero, runId);
  });
}

/** The ids of the feats whose row names this run: what the game of the run earned. */
export function featsOfRun<TRun>(user: UserDb<TRun>, runId: string): string[] {
  return user.select({ id: feats.id }).from(feats).where(and(eq(feats.runId, runId), isNotNull(feats.runId), notLike(feats.id, `${PRINTED_PREFIX}%`))).all().map((row) => row.id);
}

/** The mark's value while the first award has earned feats and its line is not told yet; `true` is a pass that has nothing left to tell. */
const TELL = "tell";

const firstAwardMark = <TRun>(user: UserDb<TRun>): unknown => user.select({ value: settings.value }).from(settings).where(eq(settings.key, FIRST_AWARD_KEY)).get()?.value;
const writeMark = <TRun>(user: UserDb<TRun>, value: boolean | typeof TELL): void => {
  user.insert(settings).values({ key: FIRST_AWARD_KEY, value }).onConflictDoUpdate({ target: settings.key, set: { value } }).run();
};

/**
 * The first launch with this build (a `settings` mark records it): judges the runs and logs already on the device and writes what they earn, with no notice for each. The rows and the mark go in
 * together; the mark says "tell" while earned feats wait for their one line (feat-news.ts, `tellFirstAward`) and is written `true` only once the line is told or nothing is to be told
 * (`settleFirstAward`), so a launch killed before a screen tells it still tells it next time. Returns how many rows it wrote, or null when it already ran.
 */
export function firstAward<TRun>(user: UserDb<TRun>, hero: HeroReader, now: number = Date.now()): number | null {
  if (firstAwardMark(user) !== undefined) return null;
  const added = awardFeats(user, hero, null, now);
  writeMark(user, added.length > 0 ? TELL : true);
  if (added.length > 0) setFirstAward(true);
  return added.length;
}

/**
 * Tells the first award's line when a screen that draws the toast is up, or lets it go: with the Feats setting On the line is told once and the mark is written after; with Quiet or Off there
 * is nothing to tell and the mark is written at once. Returns true when the line was told. A mark that is not "tell" leaves everything as it is.
 */
export function settleFirstAward<TRun>(user: UserDb<TRun>, feats: FeatsOption): boolean {
  if (firstAwardMark(user) !== TELL) {
    setFirstAward(false);
    return false;
  }
  if (feats !== "on") {
    setFirstAward(false);
    writeMark(user, true);
    return false;
  }
  const told = tellFirstAward();
  if (told) writeMark(user, true);
  return told;
}

/** The launch pass: the first award, with the heroes read from the catalog. A failure is logged and tried again at the next launch (the mark is not written). */
export function awardAtLaunch<TCat, TRun>(user: UserDb<TRun>, catalog: BaseSQLiteDatabase<"sync", TCat>): void {
  try {
    const mark = firstAwardMark(user);
    // The pass ran at an earlier launch and its line was never told: it waits for a screen again.
    if (mark === TELL) setFirstAward(true);
    if (mark !== undefined) return;
    const codes = listRunRows(user).flatMap((run) => run.heroes.flat());
    firstAward(user, heroOfCatalog(catalog, codes));
  } catch (error: unknown) {
    console.warn(`Feats were not awarded (${error instanceof Error ? error.message : "unknown error"}); it is tried again at the next launch`);
  }
}
