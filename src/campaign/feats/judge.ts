// The judge (docs/brief.md, Feats): a pure function from the catalogue, the runs and the campaign logs to the feats earned and each
// feat's progress. Progress is derived every time and never stored. The runs come oldest first: the order is the only sense of "before" a condition has, so the judge reads no
// date or time. A feat is earned by the first run that completes it (`runId`): the run that passes a test, brings a count to its multiplier, or is the last of the
// campaign a log test completes; a feat that no run completes (a printed list, a campaign with no run) names none. Pure.
import type { CampaignLog } from "../log.ts";
import type { RunRecord } from "../runs.ts";
import type { Feat } from "./catalogue.ts";
import type { AllOf, Condition } from "./conditions.ts";
import { ownSeats } from "../run-facts/run-setup.ts";
import { isWin, ownHeroCodes, passesAll, sameSeats, type HeroReader } from "./run-checks.ts";
import { THREE_QUEST_STEPS, WHOLE_PATH } from "./second-set.ts";
import { SET_GROUPS, SET_NIGHTMARE, type SetGroup } from "./set.ts";

/** What the judge reads of a saved campaign: the save, the campaign it plays and the part of its log a test reads. */
export type CampaignSave = { saveId: string; campaignId: string; log: Pick<CampaignLog, "completed" | "fallenHeroesBySeat"> & Partial<Pick<CampaignLog, "encounterPool" | "treasures" | "xpGained" | "modes" | "heroesBySeat">> };

/**
 * The printed achievement lists: each list's achievements, and the ones the player holds. `by` says when each was written and by which run (null for a ticked line), so the list's completion
 * names the run that earned the last of its lines.
 */
export type PrintedLists = { lists: readonly { id: string; achievements: readonly string[] }[]; earned: ReadonlySet<string>; by?: ReadonlyMap<string, { earnedAt: number; runId: string | null }> };

export type JudgeInput = {
  // Every run on the device, oldest first.
  runs: readonly RunRecord[];
  saves: readonly CampaignSave[];
  hero: HeroReader;
  printed?: PrintedLists;
};

/** How far a feat is: `have` of `need`, never past it. A feat of one test is 0 or 1 of 1. */
export type Progress = { have: number; need: number };

export type EarnedFeat = { id: string; runId: string | null };

export type Judgement = {
  // The feats earned, in the catalogue's order, each with the run that earned it.
  earned: readonly EarnedFeat[];
  // The progress of every feat of the catalogue.
  progress: ReadonlyMap<string, Progress>;
};

// One feat's reading: how far it is, and the order of the run that completed it (-1 for none).
type Reading = { have: number; need: number; at: number };

const NONE = -1;

type Ctx = { input: JudgeInput; order: ReadonlyMap<string, number> };

const done = (reading: Reading): boolean => reading.need > 0 && reading.have >= reading.need;
const single = (passed: boolean, at: number): Reading => ({ have: passed ? 1 : 0, need: 1, at });

function heroSet(run: RunRecord): Set<string> {
  return new Set(ownHeroCodes(run));
}

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => a.size === b.size && [...a].every((code) => b.has(code));
const disjoint = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => [...a].every((code) => !b.has(code));

function readRun(condition: Extract<Condition, { form: "run" }>, { input }: Ctx): Reading {
  const at = input.runs.findIndex((run) => passesAll(run, condition.checks, input.hero));
  return single(at !== NONE, at);
}

function readCount(condition: Extract<Condition, { form: "count" }>, need: number, { input }: Ctx): Reading {
  const seen = new Set<string>();
  let at = NONE;
  input.runs.forEach((run, index) => {
    if (!passesAll(run, condition.checks, input.hero)) return;
    for (const key of keysOf(condition.of, run, input.hero)) seen.add(key);
    if (at === NONE && seen.size >= need) at = index;
  });
  return { have: Math.min(seen.size, need), need, at };
}

function keysOf(of: "runs" | "decks" | "heroes" | "scenarios", run: RunRecord, hero: HeroReader): string[] {
  switch (of) {
    case "runs":
      return [run.id];
    case "scenarios":
      return [run.scenarioId];
    case "decks":
      return ownSeats(run.setup?.seats ?? [], run.setup).flatMap((seat) => (seat.deckId == null ? [] : [seat.deckId]));
    case "heroes":
      return ownHeroCodes(run).map((code) => hero(code)?.name ?? code);
  }
}

function readDestroy(trait: string, need: number, { input }: Ctx): Reading {
  let total = 0;
  let at = NONE;
  input.runs.forEach((run, index) => {
    total += run.play?.byTrait[trait] ?? 0;
    if (at === NONE && total >= need) at = index;
  });
  return { have: Math.min(total, need), need, at };
}

function readEarlier(relation: Extract<Condition, { form: "earlier" }>["relation"], { input }: Ctx): Reading {
  const before = new Map<string, RunRecord[]>();
  let at = NONE;
  input.runs.forEach((run, index) => {
    const earlier = before.get(run.scenarioId) ?? [];
    before.set(run.scenarioId, [...earlier, run]);
    if (at !== NONE || !earlierHolds(relation, run, earlier)) return;
    at = index;
  });
  return single(at !== NONE, at);
}

function earlierHolds(relation: Extract<Condition, { form: "earlier" }>["relation"], run: RunRecord, earlier: readonly RunRecord[]): boolean {
  if (!isWin(run)) return false;
  const wins = earlier.filter(isWin);
  switch (relation) {
    case "lostBefore":
      return earlier.some((one) => one.result === "lost");
    case "lostBeforeInProgression": {
      const mine = run.setup?.progression?.id;
      return mine !== undefined && earlier.some((one) => one.result === "lost" && one.setup?.progression?.id === mine);
    }
    case "betterScore": {
      const scores = wins.flatMap((one) => (one.score == null ? [] : [one.score]));
      return run.score != null && scores.length > 0 && run.score < Math.min(...scores);
    }
    case "otherHeroes":
      return !run.backfilled && wins.some((one) => !one.backfilled && disjoint(heroSet(run), heroSet(one)));
    case "sameHeroesNormalAndNightmare": {
      const mine = run.setup?.difficulty;
      if (mine !== "Normal" && mine !== "Nightmare") return false;
      const other = mine === "Normal" ? "Nightmare" : "Normal";
      return wins.some((one) => one.setup?.difficulty === other && sameSet(heroSet(run), heroSet(one)));
    }
  }
}

// The scenarios of a group that a cover counts: all of them, or the ones with a Nightmare deck.
const poolOf = (group: SetGroup, nightmare: boolean): readonly string[] => (nightmare ? group.scenarios.filter((id) => SET_NIGHTMARE.includes(id)) : group.scenarios);

function readCover(condition: Extract<Condition, { form: "cover" }>, { input }: Ctx): Reading {
  const needsNightmare = condition.nightmare;
  // The order of the first win of each scenario (a Nightmare win only when the cover asks for Nightmare).
  const first = new Map<string, number>();
  input.runs.forEach((run, index) => {
    if (!isWin(run) || first.has(run.scenarioId)) return;
    if (needsNightmare && run.setup?.difficulty !== "Nightmare") return;
    first.set(run.scenarioId, index);
  });
  const groups = SET_GROUPS.filter((group) => (condition.groups === "cycles" ? group.kind === "cycle" : true)).filter((group) => poolOf(group, needsNightmare).length > 0);
  const latest = (ids: readonly string[]): number => Math.max(...ids.map((id) => first.get(id) ?? NONE));
  const earliest = (ids: readonly string[]): number => Math.min(...ids.map((id) => first.get(id) ?? Number.POSITIVE_INFINITY));
  if (condition.scope === "set") {
    const pool = [...new Set(groups.flatMap((group) => poolOf(group, needsNightmare)))];
    const have = pool.filter((id) => first.has(id)).length;
    return { have, need: pool.length, at: have === pool.length ? latest(pool) : NONE };
  }
  if (condition.scope === "eachGroup") {
    const times = groups.map((group) => earliest(poolOf(group, needsNightmare))).filter((time) => Number.isFinite(time)).sort((a, b) => a - b);
    return { have: times.length, need: groups.length, at: times.length === groups.length ? (times.at(-1) ?? NONE) : NONE };
  }
  // oneGroup: the group that is furthest on shows its progress; the earliest group completed gives the run.
  let best: Reading = { have: 0, need: 1, at: NONE };
  let bestRatio = -1;
  let completed = Number.POSITIVE_INFINITY;
  for (const group of groups) {
    const pool = poolOf(group, needsNightmare);
    const have = pool.filter((id) => first.has(id)).length;
    if (have === pool.length) completed = Math.min(completed, latest(pool));
    const ratio = have / pool.length;
    if (ratio > bestRatio || (ratio === bestRatio && pool.length < best.need)) {
      best = { have, need: pool.length, at: NONE };
      bestRatio = ratio;
    }
  }
  return Number.isFinite(completed) ? { have: best.need, need: best.need, at: completed } : best;
}

// The quests won in progressions, each with the order of its first win: in every progression as one, or in one progression each.
function readPath(condition: Extract<Condition, { form: "path" }>, { input }: Ctx): Reading {
  const anywhere = new Map<string, number>();
  const inOne = new Map<string, Map<string, number>>();
  input.runs.forEach((run, index) => {
    const id = run.setup?.progression?.id;
    if (id === undefined || !isWin(run)) return;
    const own = inOne.get(id) ?? new Map<string, number>();
    inOne.set(id, own);
    for (const wins of [anywhere, own]) if (!wins.has(run.scenarioId)) wins.set(run.scenarioId, index);
  });
  if (condition.test === "whole") {
    const readings = [...inOne.values()].map((wins): Reading => {
      const orders = WHOLE_PATH.flatMap((quest) => wins.get(quest) ?? []);
      return { have: orders.length, need: WHOLE_PATH.length, at: orders.length === WHOLE_PATH.length ? Math.max(...orders) : NONE };
    });
    const complete = readings.filter(done).sort((a, b) => a.at - b.at)[0];
    return complete ?? readings.reduce((best, one) => (one.have > best.have ? one : best), { have: 0, need: WHOLE_PATH.length, at: NONE });
  }
  const completed = THREE_QUEST_STEPS.filter((step) => step.scenarios.every((quest) => anywhere.has(quest)))
    .map((step) => Math.max(...step.scenarios.map((quest) => anywhere.get(quest) ?? NONE)))
    .sort((a, b) => a - b);
  return { have: Math.min(completed.length, condition.steps), need: condition.steps, at: completed[condition.steps - 1] ?? NONE };
}

// The order of the last run of a save (NONE when it has none), or false when the save does not pass the test.
function savePasses(test: "completed" | "noFallen" | "sameHeroes", save: CampaignSave, ctx: Ctx): number | false {
  const group = SET_GROUPS.find((one) => one.id === save.campaignId && one.kind === "campaign");
  if (!group || !group.scenarios.every((id) => save.log.completed.includes(id))) return false;
  if (test === "noFallen" && save.log.fallenHeroesBySeat.some((seat) => seat.length > 0)) return false;
  const runs = ctx.input.runs.filter((run) => run.kind === "campaign" && run.refId === save.saveId);
  if (test === "sameHeroes" && (runs.length === 0 || runs.some((run) => run.backfilled || !sameSeats(run, runs[0] as RunRecord)))) return false;
  return Math.max(NONE, ...runs.map((run) => ctx.order.get(run.id) ?? NONE));
}

function readLog(condition: Extract<Condition, { form: "log" }>, ctx: Ctx): Reading {
  const campaigns = SET_GROUPS.filter((group) => group.kind === "campaign").map((group) => group.id);
  const ids = condition.campaigns === "any" || condition.campaigns === "all" ? campaigns : condition.campaigns.ids;
  const orders = ids.map((id) => {
    const passed = ctx.input.saves.filter((save) => save.campaignId === id).map((save) => savePasses(condition.test, save, ctx)).filter((at) => at !== false);
    return passed.length === 0 ? false : Math.min(...passed);
  });
  const passed = orders.filter((at) => at !== false);
  if (condition.campaigns === "any") return single(passed.length > 0, passed.length === 0 ? NONE : Math.min(...passed));
  return { have: passed.length, need: ids.length, at: passed.length === ids.length ? Math.max(...passed) : NONE };
}

function readPrinted({ input, order }: Ctx): Reading {
  const lists = input.printed?.lists.filter((list) => list.achievements.length > 0) ?? [];
  let best: Reading = { have: 0, need: 1, at: NONE };
  let bestRatio = -1;
  let complete: Reading | null = null;
  for (const list of lists) {
    const have = list.achievements.filter((id) => input.printed?.earned.has(id)).length;
    if (have === list.achievements.length) complete ??= { have, need: have, at: completedAt(list.achievements, input.printed, order) };
    const ratio = have / list.achievements.length;
    if (ratio > bestRatio) {
      best = { have, need: list.achievements.length, at: NONE };
      bestRatio = ratio;
    }
  }
  return complete ?? best;
}

// The order of the run that earned the last line of a completed list; NONE when that line was ticked by hand (a tick has no run, so an Undo never takes it back).
function completedAt(achievements: readonly string[], printed: PrintedLists | undefined, order: ReadonlyMap<string, number>): number {
  let last: { earnedAt: number; runId: string | null } | null = null;
  for (const id of achievements) {
    const row = printed?.by?.get(id);
    if (row && (last == null || row.earnedAt >= last.earnedAt)) last = row;
  }
  return last?.runId == null ? NONE : (order.get(last.runId) ?? NONE);
}

// A feat's reading by its form. The `all` forms read the others' readings, so they come after.
function read(feat: Feat, ctx: Ctx): Reading {
  const condition = feat.condition;
  switch (condition.form) {
    case "run":
      return readRun(condition, ctx);
    case "count":
      return readCount(condition, feat.multiplier, ctx);
    case "destroy":
      return readDestroy(condition.trait, feat.multiplier, ctx);
    case "earlier":
      return readEarlier(condition.relation, ctx);
    case "cover":
      return readCover(condition, ctx);
    case "log":
      return readLog(condition, ctx);
    case "path":
      return readPath(condition, ctx);
    case "printedList":
      return readPrinted(ctx);
    case "all":
      throw new Error("An all-of feat is read after the others");
  }
}

function readAll(feat: Feat, of: AllOf, catalogue: readonly Feat[], readings: ReadonlyMap<string, Reading>): Reading {
  const others = catalogue.filter((one) => one.id !== feat.id && one.set === feat.set && (of === "set" || one.tier === of));
  const mine = others.flatMap((one) => {
    const reading = readings.get(one.id);
    return reading ? [reading] : [];
  });
  const have = mine.filter(done).length;
  return { have, need: others.length, at: have === others.length ? Math.max(NONE, ...mine.map((reading) => reading.at)) : NONE };
}

/** The feats the runs and the campaign logs earn, with each feat's progress. `runs` are oldest first. */
export function judge(catalogue: readonly Feat[], input: JudgeInput): Judgement {
  const ctx: Ctx = { input, order: new Map(input.runs.map((run, index) => [run.id, index])) };
  const readings = new Map<string, Reading>();
  for (const feat of catalogue) if (feat.condition.form !== "all") readings.set(feat.id, read(feat, ctx));
  // A family's all-of feat first, then the one that reads every other feat, itself included in none.
  for (const stage of ["slayer", "kindred", "progression", "multiplayer", "set"] as const) {
    for (const feat of catalogue) if (feat.condition.form === "all" && feat.condition.of === stage) readings.set(feat.id, readAll(feat, stage, catalogue, readings));
  }
  const earned: EarnedFeat[] = [];
  const progress = new Map<string, Progress>();
  for (const feat of catalogue) {
    const reading = readings.get(feat.id) ?? { have: 0, need: 1, at: NONE };
    progress.set(feat.id, { have: reading.have, need: reading.need });
    if (done(reading)) earned.push({ id: feat.id, runId: reading.at === NONE ? null : (input.runs[reading.at]?.id ?? null) });
  }
  return { earned, progress };
}
