// The Stone and Silver feats' pairs of devices (cases.ts): for each feat, one that earns it and one a hair short of it, on runs built by hand.
import { SET_GROUPS } from "../../../src/campaign/feats/set.ts";

import type { FeatCase } from "./cases.ts";
import { known, lost, runOf, save } from "./runs.ts";

const play = (over: Parameters<typeof known>[1]) => [known({}, over)];
const heroes = (...codes: string[]) => [known({ heroes: [codes] }, {})];
const sphere = (...codes: string[]) => ({ yes: () => heroes(...codes), no: () => heroes(...codes.slice(1), "h-tact-1", "h-spirit-1") });
const GROUPS = (id: string) => SET_GROUPS.find((group) => group.id === id)?.scenarios ?? [];

export const STONE_AND_SILVER: readonly FeatCase[] = [
  { id: "the-road-goes-ever-on", yes: () => [lost()], no: () => [] },
  { id: "a-light-in-dark-places", yes: () => [runOf()], no: () => [lost()] },
  { id: "gathering-of-the-company", yes: () => [known({}, {}, { seats: [{ deckId: "d", prebuilt: false, packs: null }] })], no: () => [known({}, {}, { seats: [{ deckId: "d", prebuilt: null, packs: null }] }), known({}, {}, { seats: [{ deckId: "d", prebuilt: true, packs: null }] }), runOf()] },
  { id: "lone-wanderer", yes: () => [...play({ fewestCommitted: 1 }), ...play({ fewestCommitted: 0, questSizes: [0, 1] })], no: () => [...play({ fewestCommitted: 2 }), ...play({ fewestCommitted: null }), runOf()] },
  { id: "the-tale-begins", yes: () => [runOf({ scenarioId: "a-shadow-of-the-past" })], no: () => [runOf({ scenarioId: "a-knife-in-the-dark" }), lost({ scenarioId: "a-shadow-of-the-past" })] },
  { id: "onward", yes: () => play({ bestMargin: 20 }), no: () => play({ bestMargin: 19 }) },
  { id: "together-we-strike", yes: () => play({ mostAttackers: 3 }), no: () => play({ mostAttackers: 2 }) },
  { id: "swift-arrows", yes: () => play({ mostInCombat: 2 }), no: () => play({ mostInCombat: 1 }) },
  { id: "shield-wall", yes: () => play({ cleanMost: 3 }), no: () => play({ cleanMost: 2 }) },
  { id: "not-all-who-wander", yes: () => play({ explored: 4 }), no: () => play({ explored: 3 }) },
  { id: "the-blade-reforged", yes: () => [lost(), runOf()], no: () => [runOf(), lost(), lost({ scenarioId: "a-knife-in-the-dark" }), runOf({ scenarioId: "flight-to-the-ford" })] },

  { id: "banner-of-leadership", ...sphere("h-lead-1", "h-lead-2", "h-lead-3") },
  { id: "edge-of-tactics", ...sphere("h-tact-1", "h-tact-2") },
  { id: "flame-of-spirit", ...sphere("h-spirit-1", "h-spirit-2", "h-spirit-3") },
  { id: "leaf-of-lore", ...sphere("h-lore-1", "h-lore-2") },
  { id: "the-three-hunters", yes: () => heroes("h-aragorn", "h-legolas", "h-gimli"), no: () => heroes("h-aragorn", "h-legolas", "h-lead-1") },
  // Three heroes of four share a trait; two that share one and a third that does not are not three.
  { id: "kin-and-company", yes: () => heroes("h-lead-1", "h-lead-2", "h-lead-3", "h-tact-1"), no: () => [...heroes("h-lead-1", "h-lead-2", "h-tact-1"), ...heroes("h-lead-1", "h-lore-1", "h-spirit-1")] },
  { id: "unseen-by-the-eye", yes: () => [runOf({ threats: [30] })], no: () => [runOf({ threats: [31] }), runOf({ seatCount: 2, threats: [30, 31] }), runOf({ threats: null })] },
  { id: "edge-of-a-knife", yes: () => [runOf({ threats: [45] })], no: () => [runOf({ threats: [44] }), runOf({ threats: null })] },
  { id: "none-shall-fall", yes: () => play({}), no: () => [...play({ heroesDestroyed: 1 }), ...play({ alliesDestroyed: 1 }), runOf()] },
  { id: "last-one-standing", yes: () => [known({ seatCount: 2 }, { heroesLeft: [1, 0] })], no: () => play({ heroesLeft: [2] }) },
  { id: "swift-as-the-wind", yes: () => [runOf({ rounds: 5 })], no: () => [runOf({ rounds: 6 }), runOf({ rounds: null })] },
  { id: "stand-together", yes: () => play({ coveredEveryPlayer: true }), no: () => play({ coveredEveryPlayer: false }) },
  { id: "mighty-blow", yes: () => play({ biggestAttack: 12 }), no: () => play({ biggestAttack: 11 }) },
  {
    id: "a-better-road",
    yes: () => [runOf({ score: 100 }), runOf({ score: 90 })],
    no: () => [runOf({ score: 100 }), runOf({ score: 100 }), runOf({ scenarioId: "a-knife-in-the-dark", score: 90 }), runOf({ score: 120 })],
  },
  {
    id: "back-again",
    yes: () => [runOf(), runOf({ heroes: [["h-tact-1", "h-tact-2"]] })],
    no: () => [runOf(), runOf({ heroes: [["h-lead-1", "h-tact-2"]] }), runOf({ scenarioId: "a-knife-in-the-dark", heroes: [["h-tact-1"]] }), lost({ heroes: [["h-tact-1"]] })],
  },
  { id: "many-paths", yes: () => ["a", "b", "c", "d", "e"].map((deck) => known({}, {}, { seats: [{ deckId: deck, prebuilt: false, packs: null }] })), no: () => ["a", "b", "c", "d", "a", "b"].map((deck) => known({}, {}, { seats: [{ deckId: deck, prebuilt: false, packs: null }] })) },
  {
    id: "journeys-end",
    yes: () => ({ runs: [], saves: [save("s1", "fellowship-of-the-ring", GROUPS("fellowship-of-the-ring"))] }),
    no: () => ({ runs: [], saves: [save("s1", "fellowship-of-the-ring", GROUPS("fellowship-of-the-ring").slice(1)), save("s2", "shadows-of-mirkwood", GROUPS("shadows-of-mirkwood"))] }),
  },
  // A cycle's every scenario; a campaign's scenarios (Dream-chaser) are not a cycle's.
  { id: "a-cycle-complete", yes: () => GROUPS("oaths-of-the-rohirrim").map((scenarioId) => runOf({ scenarioId })), no: () => [...GROUPS("oaths-of-the-rohirrim").slice(1).map((scenarioId) => runOf({ scenarioId })), ...GROUPS("dream-chaser").map((scenarioId) => runOf({ scenarioId }))] },
];

