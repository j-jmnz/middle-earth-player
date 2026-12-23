// The tests of one run that a feat's condition names (conditions.ts, `Check`): each reads the run, the facts the run keeps and the heroes' printed traits and spheres, and nothing
// else. A check that needs a fact the run does not have (a run written before the facts, a back-filled one, a game rebased onto a checkpoint) fails, so such a run earns
// nothing it cannot show. It reads no date or time. Pure.
import { ENDED_BY_DEFEAT } from "../../rules/core/eliminate.ts";

import { ownSeats } from "../run-facts/run-setup.ts";
import type { RunRecord } from "../runs.ts";
import type { Check, CountFact } from "./conditions.ts";
import { CORE_PACK, LATER_QUESTS, OPTIONAL_QUESTS } from "./second-set.ts";
import { SET_GROUPS } from "./set.ts";

/** What a condition reads of a hero card: its printed name, sphere and traits. */
export type HeroInfo = { name: string; sphere: string | null; traits: readonly string[] };

export type HeroReader = (code: string) => HeroInfo | undefined;

/** A win: a won run that did not end by the fall of the last player (The Black Gate Opens ends so, and the run list words it as an end). */
export function isWin(run: RunRecord): boolean {
  return run.result === "won" && run.lossCause !== ENDED_BY_DEFEAT;
}

/** The distinct hero codes of the player's own seats: the one seat an online run's device played, or every seat. */
export function ownHeroCodes(run: RunRecord): string[] {
  return [...new Set(ownSeats(run.heroes, run.setup).flat())];
}

/** The heroes of a run as printed cards, the player's own seat on an online run; null when one is unknown, so a condition that reads heroes cannot be met by a card the data does not have. */
export function heroesOf(run: RunRecord, hero: HeroReader): HeroInfo[] | null {
  const heroes: HeroInfo[] = [];
  for (const code of ownHeroCodes(run)) {
    const info = hero(code);
    if (!info) return null;
    heroes.push(info);
  }
  return heroes;
}

// The heroes of each of the two seats of an online game; null for any other game and when a hero is unknown.
function bothPlayers(run: RunRecord, hero: HeroReader): [HeroInfo[], HeroInfo[]] | null {
  if (run.setup?.own === undefined || run.heroes.length !== 2) return null;
  const [first, second] = run.heroes.map((seat) => seat.flatMap((code) => hero(code) ?? []));
  if (!first?.length || !second?.length || first.length + second.length !== run.heroes.flat().length) return null;
  return [first, second];
}

/** Whether two runs had the same heroes in every seat, in any order within a seat. */
export const sameSeats = (a: RunRecord, b: RunRecord): boolean => a.heroes.length === b.heroes.length && a.heroes.every((seat, index) => [...seat].sort().join(",") === [...(b.heroes[index] ?? [])].sort().join(","));

const FIRSTS: ReadonlySet<string> = new Set(SET_GROUPS.flatMap((group) => (group.kind === "campaign" && group.scenarios[0] ? [group.scenarios[0]] : [])));

const FACTS: Record<CountFact, (facts: NonNullable<RunRecord["play"]>) => number> = {
  bestMargin: (facts) => facts.bestMargin,
  mostAttackers: (facts) => facts.mostAttackers,
  mostInCombat: (facts) => facts.mostInCombat,
  cleanMost: (facts) => facts.cleanMost,
  explored: (facts) => facts.explored,
  biggestAttack: (facts) => facts.biggestAttack,
};

const sum = (counts: readonly number[]): number => counts.reduce((a, b) => a + b, 0);

/** Whether the run passes one check. */
export function passes(run: RunRecord, check: Check, hero: HeroReader): boolean {
  const { play, setup } = run;
  switch (check.check) {
    case "finished":
      return true;
    case "won":
      return isWin(run);
    case "difficulty":
      return setup != null && setup.difficulty === check.is;
    case "notPrebuilt":
      return setup != null && ownSeats(setup.seats, setup).some((seat) => seat.prebuilt === false);
    case "firstOfCampaign":
      return FIRSTS.has(run.scenarioId);
    case "rounds":
      return run.rounds != null && run.rounds <= check.atMost;
    case "threatEach":
      return run.threats != null && run.threats.length > 0 && run.threats.every((threat) => threat <= check.atMost);
    case "threatAny":
      return run.threats != null && run.threats.some((threat) => threat >= check.atLeast);
    case "noCharacterLost":
      return play != null && play.heroesDestroyed + play.alliesDestroyed === 0;
    case "noHeroLost":
      return play != null && play.heroesDestroyed === 0;
    case "heroesLeft":
      return play != null && play.heroesLeft.length > 0 && sum(play.heroesLeft) === check.exactly;
    case "committed":
      // A set of facts older than `questSizes` still shows the least number committed.
      return play != null && (play.questSizes ? play.questSizes.includes(check.exactly) : play.fewestCommitted === check.exactly);
    case "fact":
      return play != null && FACTS[check.fact](play) >= check.atLeast;
    case "coveredEveryPlayer":
      return play != null && play.coveredEveryPlayer;
    case "online":
      return setup?.own !== undefined;
    case "noSharedSphere": {
      const players = bothPlayers(run, hero);
      if (players == null || players.flat().some((one) => one.sphere == null)) return false;
      const [first, second] = players;
      return first.every((one) => second.every((other) => other.sphere !== one.sphere));
    }
    case "traitOfAll": {
      const heroes = bothPlayers(run, hero)?.flat();
      return heroes?.[0] !== undefined && heroes[0].traits.some((trait) => heroes.every((one) => one.traits.includes(trait)));
    }
    case "threatGap":
      return run.threats?.length === 2 && Math.max(...run.threats) - Math.min(...run.threats) <= check.atMost;
    case "heroesLeftEach":
      return play != null && play.heroesLeft.length === 2 && play.heroesLeft.every((left) => left === check.exactly);
    case "progression":
      return setup?.progression !== undefined;
    case "optionalStep":
      return OPTIONAL_QUESTS.has(run.scenarioId);
    case "coreSetLater":
      return setup != null && LATER_QUESTS.has(run.scenarioId) && setup.seats.length > 0 && setup.seats.every((seat) => seat.packs != null && seat.packs.length > 0 && seat.packs.every((printed) => printed.includes(CORE_PACK)));
    case "endTrait":
      return play != null && play.endTraits.includes(check.trait);
    case "heroesOnlySphere": {
      const heroes = heroesOf(run, hero);
      return heroes != null && heroes.length >= 2 && heroes.every((one) => one.sphere === check.sphere);
    }
    case "oneSphere": {
      const heroes = heroesOf(run, hero);
      return heroes != null && heroes.length >= 2 && heroes[0]?.sphere != null && heroes.every((one) => one.sphere === heroes[0]?.sphere);
    }
    case "heroesOnlyTrait": {
      const heroes = heroesOf(run, hero);
      return heroes != null && heroes.length >= 2 && heroes.every((one) => one.traits.includes(check.trait));
    }
    case "heroesNamed": {
      const heroes = heroesOf(run, hero);
      return heroes != null && check.names.every((name) => heroes.some((one) => one.name === name));
    }
    case "sharedTrait": {
      const heroes = heroesOf(run, hero);
      if (heroes == null) return false;
      const counts = new Map<string, number>();
      for (const one of heroes) for (const trait of new Set(one.traits)) counts.set(trait, (counts.get(trait) ?? 0) + 1);
      return [...counts.values()].some((n) => n >= check.min);
    }
  }
}

/** Whether the run passes every check. */
export function passesAll(run: RunRecord, checks: readonly Check[], hero: HeroReader): boolean {
  return checks.every((check) => passes(run, check, hero));
}
