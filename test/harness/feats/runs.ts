// Runs, saves and heroes built by hand for the feat tests (src/campaign/feats): a test of a feat never plays a game, it hands the judge the runs a game would have written
// (`.claude/rules/code-standards.md`, Test cost). A run is a won Normal game by default with no facts; a test names only what the feat reads.
import type { HeroInfo, HeroReader } from "../../../src/campaign/feats/run-checks.ts";
import type { CampaignSave } from "../../../src/campaign/feats/judge.ts";
import type { RunRecord } from "../../../src/campaign/runs.ts";
import { PLAY_FACTS_VERSION, type PlayFacts } from "../../../src/campaign/run-facts/play-facts.ts";
import type { RunSetup } from "../../../src/campaign/run-facts/run-setup.ts";

/** The play facts of a game in which nothing happened: every count 0, three heroes left. */
export function quietPlay(over: Partial<PlayFacts> = {}): PlayFacts {
  return {
    version: PLAY_FACTS_VERSION,
    bestMargin: 0,
    fewestCommitted: null,
    destroyed: 0,
    byPhase: {},
    byAttack: 0,
    byTrait: {},
    mostInCombat: 0,
    mostAttackers: 0,
    biggestAttack: 0,
    endTraits: [],
    defences: 0,
    cleanMost: 0,
    coveredEveryPlayer: false,
    explored: 0,
    heroesDestroyed: 0,
    alliesDestroyed: 0,
    heroesLeft: [3],
    ...over,
  };
}

/** A setup of one seat with a saved deck that is not a pre-built one, on Normal. */
export function setupOf(over: Partial<RunSetup> = {}): RunSetup {
  return { difficulty: "Normal", modeCard: null, seats: [{ deckId: "deck-a", prebuilt: false, packs: null }], ...over };
}

let counter = 0;

/** A run: a Normal win of `a-shadow-of-the-past` by `h-lead-1`, `h-lore-1` and `h-spirit-1` with no setup and no play facts, as a run written before them is. */
export function runOf(over: Partial<RunRecord> = {}): RunRecord {
  counter += 1;
  return {
    id: `run-${counter}`,
    kind: "standalone",
    refId: `game-${counter}`,
    campaignId: null,
    box: "test",
    scenarioId: "a-shadow-of-the-past",
    result: "won",
    lossCause: null,
    seatCount: 1,
    heroes: [["h-lead-1", "h-lore-1", "h-spirit-1"]],
    rounds: 8,
    threats: [36],
    victoryPoints: 0,
    score: 100,
    reward: null,
    startedAt: null,
    endedAt: null,
    activeMs: null,
    engineVersion: null,
    backfilled: false,
    rebased: false,
    setup: null,
    play: null,
    ...over,
  };
}

export const lost = (over: Partial<RunRecord> = {}): RunRecord => runOf({ result: "lost", lossCause: "Threat reached 50", score: null, victoryPoints: null, ...over });

/** A win with its setup and play facts known, as a run written by this build has them. */
export const known = (over: Partial<RunRecord> = {}, play: Partial<PlayFacts> = {}, setup: Partial<RunSetup> = {}): RunRecord => runOf({ setup: setupOf(setup), play: quietPlay(play), ...over });

export const NIGHTMARE = { difficulty: "Nightmare" } as const;

const HERO_TABLE: Record<string, HeroInfo> = {
  "h-lead-1": { name: "Hero Lead One", sphere: "leadership", traits: ["Noble"] },
  "h-lead-2": { name: "Hero Lead Two", sphere: "leadership", traits: ["Noble"] },
  "h-lead-3": { name: "Hero Lead Three", sphere: "leadership", traits: ["Noble"] },
  "h-tact-1": { name: "Hero Tactics One", sphere: "tactics", traits: ["Warrior"] },
  "h-tact-2": { name: "Hero Tactics Two", sphere: "tactics", traits: ["Warrior"] },
  "h-lore-1": { name: "Hero Lore One", sphere: "lore", traits: ["Scout"] },
  "h-lore-2": { name: "Hero Lore Two", sphere: "lore", traits: ["Scout"] },
  "h-spirit-1": { name: "Hero Spirit One", sphere: "spirit", traits: ["Hobbit"] },
  "h-spirit-2": { name: "Hero Spirit Two", sphere: "spirit", traits: ["Hobbit"] },
  "h-spirit-3": { name: "Hero Spirit Three", sphere: "spirit", traits: ["Hobbit"] },
  "h-aragorn": { name: "Aragorn", sphere: "lore", traits: ["Dúnedain", "Noble", "Ranger"] },
  "h-legolas": { name: "Legolas", sphere: "tactics", traits: ["Noble", "Silvan", "Warrior"] },
  "h-gimli": { name: "Gimli", sphere: "tactics", traits: ["Dwarf", "Noble", "Warrior"] },
  "h-aragorn-2": { name: "Aragorn", sphere: "leadership", traits: ["Dúnedain", "Gondor", "Noble", "Warrior"] },
};

/** The traits of the nine peoples the Kindred feats name, each with two heroes of that people alone. */
export const PEOPLES = ["Dwarf", "Rohan", "Gondor", "Noldor", "Silvan", "Hobbit", "Dúnedain", "Dale", "Ent"] as const;
for (const people of PEOPLES) for (const n of [1, 2]) HERO_TABLE[`p-${people}-${n}`] = { name: `${people} ${n}`, sphere: "lore", traits: [people] };

/** The hero reader of the tests: the table above, and `h1`, `h2`, ... for any number of other heroes with a name each. */
export const hero: HeroReader = (code) => {
  const known = HERO_TABLE[code];
  if (known) return known;
  return /^h\d+$/.test(code) ? { name: `Hero ${code}`, sphere: "lore", traits: [] } : undefined;
};

export const save = (saveId: string, campaignId: string, completed: readonly string[], fallen: readonly (readonly string[])[] = [[]]): CampaignSave => ({ saveId, campaignId, log: { completed, fallenHeroesBySeat: fallen } });
