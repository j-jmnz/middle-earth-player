// The feats of the second set (Progression and Multiplayer), each with a device that earns it and one a hair short of it. No game is played.
import { CORE_PACK, SET_STEPS, THREE_QUEST_STEPS, WHOLE_PATH } from "../../../src/campaign/feats/second-set.ts";
import type { PlayFacts } from "../../../src/campaign/run-facts/play-facts.ts";
import type { RunSetup } from "../../../src/campaign/run-facts/run-setup.ts";
import type { RunRecord } from "../../../src/campaign/runs.ts";
import type { FeatCase } from "./cases.ts";
import { known, lost, NIGHTMARE, setupOf } from "./runs.ts";

const TAG = { id: "p1", step: "core-set" };
const OTHER = { id: "p2", step: "core-set" };
const OPTIONAL = SET_STEPS.find((step) => step.optional)?.scenarios[0] ?? "x";
const FIRST = "passage-through-mirkwood";
const LATER = "into-the-pit";

/** A win dealt from a progression. */
const dealt = (scenarioId: string, setup: Partial<RunSetup> = {}): RunRecord => known({ scenarioId }, {}, { progression: TAG, ...setup });
const lostIn = (progression: RunSetup["progression"]): RunRecord => lost({ scenarioId: FIRST, setup: setupOf(progression ? { progression } : {}) });
const packs = (...printed: string[][]): Partial<RunSetup> => ({ seats: [{ deckId: null, prebuilt: false, packs: printed }] });
const boxes = (n: number): RunRecord[] => THREE_QUEST_STEPS.slice(0, n).flatMap((step) => step.scenarios.map((id) => dealt(id)));

const TABLE = [["h-lead-1", "h-lead-2"], ["h-tact-1", "h-tact-2"]];
/** A win of an online table, this device on the first seat. */
const online = (over: Partial<RunRecord> = {}, play: Partial<PlayFacts> = {}, setup: Partial<RunSetup> = {}): RunRecord =>
  known({ seatCount: 2, heroes: TABLE, threats: [30, 40], ...over }, { heroesLeft: [2, 2], ...play }, { own: 0, ...setup });
/** The same table played by one player on one device. */
const twoHanded = (over: Partial<RunRecord> = {}, play: Partial<PlayFacts> = {}): RunRecord => known({ seatCount: 2, heroes: TABLE, threats: [30, 40], ...over }, { heroesLeft: [2, 2], ...play });
const hats = (n: number): RunRecord[] => Array.from({ length: n }, (_, at) => online({ heroes: [[`h${at}`], [`h${at + 100}`]] }));

const everyProgression = (): RunRecord[] => [
  lostIn(TAG),
  ...WHOLE_PATH.map((id) => dealt(id)),
  dealt(LATER, packs([CORE_PACK])),
  dealt(FIRST, NIGHTMARE),
];
const everyOnline = (): RunRecord[] => [
  online({ threats: [30, 31], rounds: 5 }, { heroesLeft: [1, 1] }, NIGHTMARE),
  online({ heroes: [["h-lead-1"], ["h-lead-2"]] }),
  ...WHOLE_PATH.slice(0, 10).map((scenarioId) => online({ scenarioId })),
  ...hats(15),
];

export const SECOND_CASES: readonly FeatCase[] = [
  { id: "first-milestone", yes: () => [dealt(FIRST)], no: () => [known({ scenarioId: FIRST }), lostIn(TAG)] },
  { id: "ten-stones-laid", yes: () => WHOLE_PATH.slice(0, 10).map((id) => dealt(id)), no: () => [...WHOLE_PATH.slice(0, 9).map((id) => dealt(id)), dealt(FIRST), known({ scenarioId: WHOLE_PATH[9] ?? "x" })] },
  { id: "second-attempt", yes: () => [lostIn(TAG), dealt(FIRST)], no: () => [lostIn(undefined), lostIn(OTHER), dealt(FIRST), lostIn(TAG)] },
  { id: "side-path", yes: () => [dealt(OPTIONAL)], no: () => [dealt(FIRST), known({ scenarioId: OPTIONAL })] },
  { id: "old-tools", yes: () => [dealt(LATER, packs([CORE_PACK], ["Other", CORE_PACK]))], no: () => [dealt(LATER, packs([CORE_PACK], ["Other"])), dealt(FIRST, packs([CORE_PACK])), dealt(LATER), known({ scenarioId: LATER }, {}, packs([CORE_PACK]))] },
  { id: "darker-return", yes: () => [dealt(FIRST, NIGHTMARE)], no: () => [dealt(FIRST), known({}, {}, NIGHTMARE)] },
  { id: "box-by-box", yes: () => boxes(5), no: () => boxes(5).slice(1) },
  { id: "halfway-marker", yes: () => WHOLE_PATH.slice(0, 50).map((id) => dealt(id)), no: () => WHOLE_PATH.slice(0, 49).map((id) => dealt(id)) },
  { id: "end-of-the-line", yes: () => WHOLE_PATH.map((id) => dealt(id)), no: () => WHOLE_PATH.map((id, at) => dealt(id, { progression: at === 0 ? OTHER : TAG })) },
  { id: "the-full-shelf", yes: everyProgression, no: () => everyProgression().slice(1) },

  { id: "two-at-the-table", yes: () => [online()], no: () => [twoHanded(), { ...online(), result: "lost", lossCause: "x" }] },
  { id: "different-strengths", yes: () => [online()], no: () => [twoHanded(), online({ heroes: [["h-lead-1", "h-tact-1"], ["h-tact-2"]] }), online({ heroes: [["h-lead-1"], ["unknown"]] })] },
  { id: "common-cause", yes: () => [online({ heroes: [["h-aragorn", "h-legolas"], ["h-gimli"]] })], no: () => [online(), twoHanded({ heroes: [["h-aragorn"], ["h-gimli"]] })] },
  { id: "even-load", yes: () => [online({ threats: [33, 30] })], no: () => [online({ threats: [34, 30] }), twoHanded({ threats: [30, 30] })] },
  { id: "quick-accord", yes: () => [online({ rounds: 5 })], no: () => [online({ rounds: 6 }), twoHanded({ rounds: 5 })] },
  { id: "held-by-a-thread", yes: () => [online({}, { heroesLeft: [1, 1] })], no: () => [online({}, { heroesLeft: [1, 0] }), online({}, { heroesLeft: [1, 2] }), twoHanded({}, { heroesLeft: [1, 1] })] },
  { id: "shared-night", yes: () => [online({}, {}, NIGHTMARE)], no: () => [online(), known({}, {}, NIGHTMARE)] },
  { id: "ten-shared-roads", yes: () => WHOLE_PATH.slice(0, 10).map((scenarioId) => online({ scenarioId })), no: () => [...WHOLE_PATH.slice(0, 9).map((scenarioId) => online({ scenarioId })), twoHanded({ scenarioId: WHOLE_PATH[9] ?? "x" })] },
  // The other player's heroes count for nothing.
  { id: "many-hats", yes: () => hats(15), no: () => hats(14) },
  { id: "good-neighbours", yes: everyOnline, no: () => everyOnline().slice(1) },
];
