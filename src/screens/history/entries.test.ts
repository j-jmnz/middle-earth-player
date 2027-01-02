// History's cards: how a playthrough, a game are worded, and where a game's card leads.
import { describe, expect, it } from "vitest";

import { emptyLog } from "../../campaign/log";
import type { RunRecord } from "../../campaign/runs";
import { PATH, progression } from "../../campaign/progression/test-kit";
import type { ListedStandalone, StandaloneLoadout } from "../../campaign/standalone";
import { deleteGameSentence, gameColumns, gameDestination, gameWords, progressionWords, runCells, linesOnce, saveWords } from "./entries";
import type { Journey } from "../progression/hub";
import type { LibrarySave } from "./read";
import type { SaveLine } from "./save-line";

const name = (code: string) => `N${code}`;

function run(id: string, overrides: Partial<RunRecord> = {}): RunRecord {
  return { id, kind: "campaign", refId: "save-a", campaignId: "fellowship-of-the-ring", box: "fellowship-of-the-ring", scenarioId: "a-shadow-of-the-past", result: "won", lossCause: null, seatCount: 1, heroes: [["1", "2"]], rounds: 4, threats: [30], victoryPoints: 0, score: 44, reward: null, startedAt: null, endedAt: Date.UTC(2026, 9, 24, 12), activeMs: null, engineVersion: 6, backfilled: false, rebased: false, setup: null, play: null, ...overrides };
}

const loadout = { difficulty: "Normal", seats: [{ heroes: ["1", "2"] }] } as unknown as StandaloneLoadout;

function game(overrides: Partial<ListedStandalone> = {}): ListedStandalone {
  return { id: "g1", campaignId: "fellowship-of-the-ring", scenarioId: "a-shadow-of-the-past", seatCount: 1, loadout, active: null, result: null, ...overrides };
}

function save(next: SaveLine["next"]): LibrarySave {
  const log = { ...emptyLog(1), heroesBySeat: [["1", "2"]] };
  return { id: "save-a", save: { id: "save-a", campaignId: "fellowship-of-the-ring", seatCount: 1, log, loadout: null, active: false }, line: { name: "Fellowship of the Ring", seats: "True solo", done: 2, total: 6, next, path: [] } };
}

const node = { id: "flight-to-the-ford", number: 3, name: "Flight to the Ford", status: "current", reward: [], score: null } as unknown as Extract<SaveLine["next"], { node: unknown }>["node"];

describe("history cards", () => {
  it("leads a game to its table, its outcome, a new deal, or nowhere", () => {
    expect(gameDestination(game({ active: { engineVersion: 6, dataHash: 1, world: null } }), false)).toMatchObject({ to: "table", word: "Resume" });
    expect(gameDestination(game({ result: { outcome: "lost", reason: null, rounds: 3 } }), true)).toMatchObject({ to: "outcome", word: "See the outcome" });
    expect(gameDestination(game(), false)).toMatchObject({ to: "again", word: "Play again" });
    expect(gameDestination(game({ loadout: null }), false)).toBeNull();
  });

  it("says what Delete asks of a game", () => {
    expect(deleteGameSentence("A Shadow of the Past, True solo")).toBe("Delete A Shadow of the Past, True solo? It is gone for good. Your decks stay.");
  });

  it("words a playthrough with what is next, muted once it is archived, and its newest run to a screen reader", () => {
    const runs = [run("b", { result: "lost", lossCause: "Threat reached 50" }), run("a")];
    const live = saveWords(save({ kind: "begin", node }), runs, null, false, name);
    expect(live.lines).toEqual([
      { text: "True solo · 2 of 6 completed", tone: "muted" },
      { text: "N1, N2", tone: "muted" },
      { text: "Next: Flight to the Ford", tone: "accent" },
    ]);
    expect(live.firstSeat).toEqual(["1", "2"]);
    expect(live.spoken).toContain("2 runs, latest: A Shadow of the Past, Lost · Threat reached 50");
    expect(saveWords(save({ kind: "begin", node }), [], null, true, name).lines.at(-1)).toEqual({ text: "Next: Flight to the Ford", tone: "muted" });
    expect(saveWords(save({ kind: "finished" }), [], null, false, name).lines.at(-1)).toEqual({ text: "Campaign won", tone: "accent" });
    expect(saveWords(save({ kind: "finished" }), [], null, false, name).spoken).toContain("No runs yet");
  });

  it("words a progression with the steps won and its quest, and one with every step won", () => {
    const standing = { step: PATH.steps[1]!, stepNumber: 2, scenarioId: "a-shadow-of-the-past", nightmare: false, done: 1, total: 4 };
    const games = { open: null, newest: "g", last: { seats: 2 as const, heroes: [["1"], ["2"]] }, at: 1 };
    const journey: Journey = { progression: progression({ name: "My run" }), standing, games, heroes: [["1"], ["2"]], at: 1 };
    const live = progressionWords(journey, false, name);
    expect(live).toMatchObject({ title: "My run", firstSeat: ["1"], spoken: "Progression: My run, step 2, 1 of 4 steps won. Next: A Shadow of the Past" });
    expect(live.lines).toEqual([
      { text: "Two-handed · 1 of 4 steps won", tone: "muted" },
      { text: "N1 / N2", tone: "muted" },
      { text: "Next: A Shadow of the Past", tone: "accent" },
    ]);
    expect(progressionWords(journey, true, name).lines.at(-1)?.tone).toBe("muted");
    const walked = progressionWords({ ...journey, standing: null, games: { ...games, last: null }, heroes: [] }, false, name);
    expect(walked.lines).toEqual([{ text: "Every step is won.", tone: "accent" }]);
    expect(walked.spoken).toBe("Progression: My run. Every step is won.");
  });

  it("says the engine's \"No seats remain\" as \"Every player is eliminated\" on a playthrough, a game and a spoken run", () => {
    const runs = [run("b", { result: "lost", lossCause: "No seats remain" })];
    expect(saveWords(save({ kind: "begin", node }), runs, null, false, name).spoken).toContain("Lost · Every player is eliminated");
    const lost = game({ result: { outcome: "lost", reason: "No seats remain", rounds: 3 } });
    const words = gameWords(lost, run("g", { kind: "standalone", result: "lost", lossCause: "No seats remain", rounds: 3, threats: [50], score: null }), "See the outcome", false, name);
    expect(words.lines).toContainEqual({ text: "Every player is eliminated", tone: "danger" });
    expect(JSON.stringify(words)).not.toContain("No seats remain");
  });

  it("leaves the heroes line out where the party under it names them all, with or without the Ring-bearer", () => {
    const { lines, seats } = saveWords(save({ kind: "begin", node }), [], null, false, name);
    const texts = (below: string[][][]) => linesOnce(lines, seats, below, name, (code) => code === "frodo").map((line) => line.text);
    expect(texts([])).toContain("N1, N2");
    expect(texts([[["1", "2", "frodo"]]])).toEqual(["True solo · 2 of 6 completed", "Next: Flight to the Ford"]);
    // A run with other heroes says nothing of the ones who play now.
    expect(texts([[["1", "3"]]])).toContain("N1, N2");
    expect(texts([[["1", "2", "3"]]])).toContain("N1, N2");
    expect(texts([[["1", "2"], ["4"]]])).toContain("N1, N2");
  });

  it("words a game with its status, setup, run and where it leads", () => {
    const lost = game({ result: { outcome: "lost", reason: "Threat reached 50", rounds: 3 } });
    const words = gameWords(lost, run("g", { kind: "standalone", result: "lost", lossCause: "Threat reached 50", rounds: 3, threats: [50], score: null }), "See the outcome", false, name);
    expect(words.chip).toEqual({ label: "Lost", tone: "danger" });
    expect(words.lines).toEqual([
      { text: "True solo · Normal · The Fellowship of the Ring Saga Expansion", tone: "muted" },
      { text: "N1, N2", tone: "muted" },
      { text: "Threat reached 50", tone: "danger" },
      { text: "24 Oct 2026 · 3 rounds · threat 50", tone: "muted" },
      { text: "See the outcome", tone: "accent" },
    ]);
    // Managing leaves the run out.
    expect(gameWords(lost, null, null, false, name).lines).toHaveLength(2);
  });

  it("marks a fan-made scenario's game and playthrough, and no official one", () => {
    expect(gameWords(game({ scenarioId: "ambush-at-erelas" }), null, null, false, name).fanMade).toBe(true);
    expect(gameWords(game(), null, null, false, name).fanMade).toBe(false);
    expect(saveWords(save({ kind: "finished" }), [], null, false, name).fanMade).toBe(false);
  });

  it("marks a game dealt for a progression with its name, and words it for a screen reader; a game of a progression the player no longer has has no mark", () => {
    const tagged = game({ loadout: { ...loadout, progression: { id: "p1", step: "core-set" } } });
    const names = (id: string) => (id === "p1" ? "Progression 2" : null);
    const words = gameWords(tagged, null, null, false, name, undefined, names);
    expect(words.progression).toBe("Progression 2");
    expect(words.spoken).toContain("Progression: Progression 2");
    expect(gameWords(tagged, null, null, false, name, undefined, () => null).progression).toBeUndefined();
    expect(gameWords(game(), null, null, false, name, undefined, names).progression).toBeUndefined();
  });
});

describe("a wide card's columns", () => {
  it("puts a win's score in its own column and leaves it out of the detail", () => {
    const cells = runCells(run("r1"), name);
    expect(cells.score).toBe("Score 44");
    expect(cells.mode).toBe("True solo");
    expect(cells.detail).toBe("4 rounds · threat 30 · 0 victory points");
    expect(runCells(run("r2", { result: "lost" }), name).score).toBe("");
  });

  it("gives a game its date, mode and score, and keeps the box, the heroes and where it leads under them", () => {
    const columns = gameColumns(game(), run("r1", { kind: "standalone" }), "See the outcome", false, name);
    expect(columns.mode).toBe("True solo · Normal");
    expect(columns.score).toBe("Score 44");
    expect(columns.lines.map((line) => line.text)).toEqual(["The Fellowship of the Ring Saga Expansion", "N1, N2", "4 rounds · threat 30 · 0 victory points", "See the outcome"]);
  });
});
