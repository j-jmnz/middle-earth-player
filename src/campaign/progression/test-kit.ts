// Test helpers for the progression: a small path, a progression on it and the run rows the judge reads. Never imported by the app.
import type { Difficulty } from "../../catalog/scenario-data.ts";
import type { RunSetup } from "../run-facts/run-setup.ts";
import type { JudgedRun } from "./judge.ts";
import type { Progression } from "./row.ts";
import type { ProgressionPath, ProgressionStep } from "./schema.ts";

const step = (id: string, scenarios: string[], packs: string[], extra: Partial<ProgressionStep> = {}): ProgressionStep => ({ id, name: id.toUpperCase(), product: id, released: "2011-01-01", campaign: "c", scenarios, packs, optional: false, saga: false, ...extra });

/** Core (three quests, pack P1), B (one quest, P2), O (optional, no pack), S (a Saga Expansion, PS), C (P3), F (fan-made, PF). */
export const PATH: ProgressionPath = {
  id: "test",
  name: "Test path",
  unplaced: [],
  steps: [
    step("a", ["a1", "a2", "a3"], ["P1"]),
    step("b", ["b1"], ["P2"]),
    step("o", ["o1"], [], { optional: true }),
    step("s", ["s1", "s2", "s3"], ["PS"], { saga: true }),
    step("c", ["c1"], ["P3", "P1"]),
    step("f", ["f1"], ["PF"], { origin: { publisher: "alep" } }),
  ],
};

/** Core (P1), then cycle X in two products (X1 with P2, X2 with P3) around an optional step (PO) and a Saga Expansion (PS), then cycle Y (P4). */
export const CYCLES: ProgressionPath = {
  id: "cycles",
  name: "Path with cycles",
  unplaced: [],
  steps: [
    step("a", ["a1"], ["P1"], { campaign: "core" }),
    step("b", ["b1"], ["P2"], { campaign: "x" }),
    step("o", ["o1"], ["PO"], { campaign: "alone", optional: true }),
    step("s", ["s1"], ["PS"], { campaign: "saga", saga: true }),
    step("c", ["c1"], ["P3"], { campaign: "x" }),
    step("d", ["d1"], ["P4"], { campaign: "y" }),
  ],
};

/** Core (three quests, P1), B (one quest, P2), N (the release of Core's Nightmare decks, optional, no pack), C (P3). Its runs at Nightmare name step "n" in their tag. */
export const NIGHTMARES: ProgressionPath = {
  id: "nightmares",
  name: "Path with Nightmare decks",
  unplaced: [],
  steps: [step("a", ["a1", "a2", "a3"], ["P1"]), step("b", ["b1"], ["P2"]), step("n", ["a1", "a2", "a3"], [], { optional: true, nightmare: true }), step("c", ["c1"], ["P3"])],
};

export const progression = (extra: Partial<Progression> = {}): Progression => ({ id: "p1", name: "Progression", path: "test", sagas: false, cards: "pack", start: "a", skipped: [], deckList: "list", ...extra });

type RunOptions = { result?: "won" | "lost"; difficulty?: Difficulty; packs?: string[][] | null; tag?: { id: string; step: string } | null; kind?: "campaign" | "standalone"; campaignId?: string | null; seats?: number };

/** A run row: a win at Normal by default, tagged for progression "p1" at the step of the quest's letter, with a deck from that step's pack. */
export function run(scenarioId: string, options: RunOptions = {}): JudgedRun {
  const stepId = scenarioId.slice(0, 1);
  const tag = options.tag === undefined ? { id: "p1", step: stepId } : options.tag;
  const packs = options.packs === undefined ? [["P1"]] : options.packs;
  const seats = Array.from({ length: options.seats ?? 1 }, () => ({ deckId: "deck", prebuilt: false, packs }));
  const setup: RunSetup = { difficulty: options.difficulty ?? "Normal", modeCard: null, seats, ...(tag ? { progression: tag } : {}) };
  return { run: { scenarioId, result: options.result ?? "won", kind: options.kind ?? "standalone", campaignId: options.campaignId ?? null }, setup };
}
