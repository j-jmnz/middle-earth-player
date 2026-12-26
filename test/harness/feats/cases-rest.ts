// The Gold, Nightmare, Slayer, Kindred and Mithril feats' pairs of devices (cases.ts): one that earns each and one a hair short of it, on runs built by hand.
import { SECOND_CASES } from "./cases-second.ts";
import { FEATS } from "../../../src/campaign/feats/catalogue.ts";
import { SAGA_CAMPAIGNS, SET_GROUPS, SET_NIGHTMARE, SET_SCENARIOS } from "../../../src/campaign/feats/set.ts";
import type { RunRecord } from "../../../src/campaign/runs.ts";

import { together, type FeatCase, type Scene } from "./cases.ts";
import { STONE_AND_SILVER } from "./cases-first.ts";
import { known, NIGHTMARE, PEOPLES, runOf, save, setupOf } from "./runs.ts";

const scenarios = (id: string): readonly string[] => SET_GROUPS.find((group) => group.id === id)?.scenarios ?? [];
const CAMPAIGNS = SET_GROUPS.filter((group) => group.kind === "campaign");
const wins = (ids: readonly string[], setup: Parameters<typeof setupOf>[0] = {}): RunRecord[] => ids.map((scenarioId) => known({ scenarioId }, {}, setup));
const nightmare = (over: Partial<RunRecord> = {}, play: Parameters<typeof known>[1] = {}): RunRecord => known(over, play, NIGHTMARE);
const only = (...codes: string[]): RunRecord => known({ heroes: [codes] }, {});

// A campaign played in a save: its runs (kind campaign, the save's id) and its log.
function played(saveId: string, campaignId: string, heroes: readonly string[][][], fallen: readonly (readonly string[])[] = [[]], backfilled = false): Scene {
  const runs = heroes.map((seats, at) => runOf({ kind: "campaign", refId: saveId, campaignId, scenarioId: scenarios(campaignId)[at] ?? "x", heroes: seats, backfilled }));
  return { runs, saves: [save(saveId, campaignId, scenarios(campaignId), fallen)] };
}
const SAME = (n: number): string[][][] => Array.from({ length: n }, () => [["h-lead-1", "h-lore-1"]]);

const COUNTS: readonly (readonly [string, string, number])[] = [
  ["orc-slayer", "Orc", 100],
  ["goblin-slayer", "Goblin", 80],
  ["spider-slayer", "Spider", 50],
  ["warg-slayer", "Warg", 45],
  ["troll-slayer", "Troll", 25],
  ["barrow-bane", "Undead", 100],
  ["scourge-of-the-corsairs", "Corsair", 130],
  ["ringwraith-slayer", "Nazgûl", 25],
  ["dragon-slayer", "Dragon", 1],
];
// The enemies of a trait destroyed over a lost game and a won one: the count is of every game.
const slain = (trait: string, n: number): RunRecord[] => (n === 0 ? [] : [lostGame({ [trait]: n - Math.floor(n / 2) }), known({}, { byTrait: { [trait]: Math.floor(n / 2) } })]);
const lostGame = (byTrait: Record<string, number>): RunRecord => ({ ...known({}, { byTrait }), result: "lost", lossCause: "x", score: null });
const everySlayer = (): RunRecord[] => [...COUNTS.flatMap(([, trait, n]) => slain(trait, n)), known({}, { endTraits: ["Balrog"] })];

const PEOPLE_FEATS: readonly (readonly [string, string])[] = [
  ["durins-folk", "Dwarf"],
  ["riders-of-the-mark", "Rohan"],
  ["men-of-gondor", "Gondor"],
  ["the-firstborn", "Noldor"],
  ["under-leaf-and-bough", "Silvan"],
  ["stout-hearts", "Hobbit"],
  ["rangers-of-the-north", "Dúnedain"],
  ["men-of-dale", "Dale"],
  ["shepherds-of-the-trees", "Ent"],
];
const everyPeople = (): RunRecord[] => PEOPLES.map((people) => only(`p-${people}-1`, `p-${people}-2`));

const NIGHTMARE_GROUP = [...SET_GROUPS].filter((group) => group.scenarios.some((id) => SET_NIGHTMARE.includes(id))).sort((a, b) => a.scenarios.filter((id) => SET_NIGHTMARE.includes(id)).length - b.scenarios.filter((id) => SET_NIGHTMARE.includes(id)).length)[0];
const nightmareIds = (NIGHTMARE_GROUP?.scenarios ?? []).filter((id) => SET_NIGHTMARE.includes(id));
const distinct = (n: number): RunRecord[] => Array.from({ length: n }, (_, at) => runOf({ heroes: [[`h${at}`]] }));

const REST: readonly FeatCase[] = [
  { id: "a-hundred-victories", yes: () => Array.from({ length: 100 }, () => runOf()), no: () => [...Array.from({ length: 99 }, () => runOf()), runOf({ result: "lost", lossCause: "x" })] },
  { id: "a-victory-in-every-land", yes: () => SET_GROUPS.map((group) => runOf({ scenarioId: group.scenarios[0] ?? "x" })), no: () => SET_GROUPS.slice(1).map((group) => runOf({ scenarioId: group.scenarios[0] ?? "x" })) },
  { id: "the-free-peoples", yes: () => distinct(40), no: () => [...distinct(38), runOf({ heroes: [["h-aragorn"]] }), runOf({ heroes: [["h-aragorn-2"]] }), runOf({ heroes: [["h1"]] })] },
  { id: "no-one-left-behind", yes: () => played("s", "fellowship-of-the-ring", SAME(6)), no: () => played("s", "fellowship-of-the-ring", SAME(6), [["h-lead-1"]]) },
  { id: "faithful-company", yes: () => played("s", "fellowship-of-the-ring", SAME(6)), no: () => together([played("s", "fellowship-of-the-ring", [...SAME(5), [["h-lead-1", "h-tact-1"]]]), played("t", "mirkwood-paths", SAME(5), [[]], true)]) },
  { id: "the-saga-entire", yes: () => ({ runs: [], saves: SAGA_CAMPAIGNS.map((id) => save(`s-${id}`, id, scenarios(id))) }), no: () => ({ runs: [], saves: SAGA_CAMPAIGNS.slice(1).map((id) => save(`s-${id}`, id, scenarios(id))) }) },
  {
    id: "keeper-of-the-lists",
    yes: () => ({ runs: [], printed: { lists: [{ id: "list", achievements: ["a", "b"] }], earned: new Set(["a", "b"]) } }),
    no: () => ({ runs: [], printed: { lists: [{ id: "list", achievements: ["a", "b"] }], earned: new Set(["a"]) } }),
  },
  { id: "keeper-of-the-red-book", yes: () => ({ runs: [], saves: CAMPAIGNS.map((group) => save(`s-${group.id}`, group.id, group.scenarios)) }), no: () => ({ runs: [], saves: CAMPAIGNS.slice(1).map((group) => save(`s-${group.id}`, group.id, group.scenarios)) }) },
  { id: "captain-of-the-west", yes: () => wins(SET_SCENARIOS), no: () => wins(SET_SCENARIOS.slice(1)) },

  { id: "into-the-dark", yes: () => [nightmare()], no: () => [known(), runOf()] },
  { id: "alone-in-the-night", yes: () => [nightmare({}, { heroesLeft: [1] })], no: () => [nightmare({}, { heroesLeft: [2] }), known({}, { heroesLeft: [1] })] },
  { id: "not-one-lost", yes: () => [nightmare()], no: () => [nightmare({}, { heroesDestroyed: 1 }), runOf()] },
  { id: "before-the-dawn", yes: () => [nightmare({ rounds: 6 })], no: () => [nightmare({ rounds: 7 }), known({ rounds: 6 })] },
  { id: "under-the-eye", yes: () => [nightmare({ threats: [35] })], no: () => [nightmare({ threats: [36] }), known({ threats: [30] })] },
  { id: "one-banner-in-the-night", yes: () => [nightmare({ heroes: [["h-lead-1", "h-lead-2"]] })], no: () => [nightmare({ heroes: [["h-lead-1", "h-tact-1"]] }), known({ heroes: [["h-lead-1", "h-lead-2"]] })] },
  {
    id: "the-same-company",
    yes: () => [known({}, {}, {}), nightmare()],
    no: () => [known({}, {}, { difficulty: "Easy" }), nightmare(), known({ scenarioId: "a-knife-in-the-dark" }), nightmare({ heroes: [["h-tact-1"]] })],
  },
  { id: "a-cycle-of-nights", yes: () => nightmareIds.map((scenarioId) => nightmare({ scenarioId })), no: () => [...nightmareIds.slice(1).map((scenarioId) => nightmare({ scenarioId })), known({ scenarioId: nightmareIds[0] ?? "x" })] },
  { id: "through-shadow", yes: () => SET_NIGHTMARE.slice(0, 10).map((scenarioId) => nightmare({ scenarioId })), no: () => [...SET_NIGHTMARE.slice(0, 9).map((scenarioId) => nightmare({ scenarioId })), nightmare({ scenarioId: SET_NIGHTMARE[0] ?? "x" })] },
  { id: "unbroken-by-shadow", yes: () => SET_NIGHTMARE.map((scenarioId) => nightmare({ scenarioId })), no: () => SET_NIGHTMARE.slice(1).map((scenarioId) => nightmare({ scenarioId })) },

  ...COUNTS.map(([id, trait, n]): FeatCase => ({ id, yes: () => slain(trait, n), no: () => slain(trait, n - 1) })),
  { id: "flame-of-udun", yes: () => [known({}, { endTraits: ["Balrog"] })], no: () => [known({}, { endTraits: ["Orc"] }), { ...known({}, { endTraits: ["Balrog"] }), result: "lost", lossCause: "x" }] },
  { id: "foe-hammer", yes: everySlayer, no: () => everySlayer().slice(0, -1) },

  ...PEOPLE_FEATS.map(([id, people]): FeatCase => ({ id, yes: () => [only(`p-${people}-1`, `p-${people}-2`)], no: () => [only(`p-${people}-1`), only(`p-${people}-1`, "h-lead-1")] })),
  { id: "the-last-alliance", yes: everyPeople, no: () => everyPeople().slice(1) },
];

export const ALL_CASES: readonly FeatCase[] = [...STONE_AND_SILVER, ...REST];
export const REST_CASES: readonly FeatCase[] = REST;

/** Every device of every feat but True-silver's, as one device. With the device of `without` left out, one feat is short. */
const others = (without: string | null): Scene => together(ALL_CASES.filter((one) => one.id !== without).map((one) => one.yes()));

export const TRUE_SILVER: FeatCase = { id: "true-silver", yes: () => others(null), no: () => others("captain-of-the-west") };
export const CASE_IDS: readonly string[] = [...ALL_CASES, ...SECOND_CASES, TRUE_SILVER].map((one) => one.id);
export const MISSING_FROM_CASES: readonly string[] = FEATS.filter((feat) => !CASE_IDS.includes(feat.id)).map((feat) => feat.id);
