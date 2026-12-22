// Rules: mec108.time-x, rr.player-elimination, rr.step-3-4 (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { drive, idOf, opened, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { PARTY_POLICY, partyLoadout, partyWorld } from "../../../../test/scenarios/pies-for-the-party/game.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { reduce, startScenario, type ScenarioState } from "../../../rules/engine/reduce.ts";
import { buildStart } from "../../start.ts";

const ID = "pies-for-the-party";
const FOODS = ["307052", "307053", "307054", "307055", "307056"];

// The printed cards are read once for the file.
const world = partyWorld();

// The scenario's own Setup from data/, a seeded standalone game of `seats` players, past the opening hands.
async function setUp(seats: 1 | 2, effects: readonly Effect[]): Promise<ScenarioState> {
  const { cards } = await world;
  const ctx = { cards, effects };
  const start = buildStart({ campaign: loadCampaign("fell-summer"), scenario: loadAnyScenario(ID), seatCount: seats, seed: 7, threatModifier: 0, seats: partyLoadout(seats), effects, difficulty: "Normal", mode: "standalone" });
  let state = startScenario(start, ctx);
  for (let guard = 0; guard < seats && state.window?.kind === "mulligan"; guard += 1) {
    const kept = reduce(state, { type: "Keep" }, ctx);
    if (!kept.ok) throw new Error("Keep was refused");
    state = kept.state;
  }
  return state;
}
const codesIn = (state: ScenarioState, ids: readonly string[]): string[] => ids.map((id) => state.cards[id]?.code ?? "");

describe("Pies for the Party: the standalone game", () => {
  it("has a filler policy for the auto-player", () => expect(PARTY_POLICY.scout).toBe(""));

  lineSpec("307097:A:1", "Setup: each player engages a Rascals and takes a different random Food with 5 tokens; The East Road is staged, the Tree and the other Foods are set aside", async (effects) => {
    for (const seats of [1, 2] as const) {
      const state = await setUp(seats, effects);
      const players = state.seats.slice(0, seats);
      expect(players.map((seat) => codesIn(state, seat.engaged))).toEqual(players.map(() => ["307051"]));
      const foods = players.map((seat) => seat.play.filter((id) => FOODS.includes(state.cards[id]?.code ?? "")));
      expect(foods.map((held) => held.map((id) => state.cards[id]?.resources))).toEqual(players.map(() => [5]));
      expect(new Set(foods.flat().map((id) => state.cards[id]?.code)).size).toBe(seats);
      expect(codesIn(state, state.staging).filter((code) => code === "307050")).toHaveLength(1);
      expect(codesIn(state, state.setAside).filter((code) => FOODS.includes(code))).toHaveLength(FOODS.length - seats);
      expect(codesIn(state, state.setAside)).toContain("307049");
    }
  });

  lineSpec("307097:B:1", "Time 5: stage 1B starts with 5 time counters", async (effects) => {
    const state = await setUp(1, effects);
    expect(state.cards[state.questStage ?? ""]?.resources).toBe(5);
  });

  // A whole win in a scene, played through every round end: East Road Toll takes a token in the first round, five rounds of stage 1B pass, stage 2 refills the Food and the players hold on to the end of its round.
  it("wins from stage 1B to the end of stage 2B", () => {
    const made = tableFromLayout(ID, { stage: "307097", timeCounters: 5, play: [{ code: "307053", resources: 5, seat: 0 }], setAside: ["307049"], deck: ["307062", ...Array<string>(30).fill("treachery")], phase: "Quest" });
    const stages = new Set<string>();
    let refilled = -1;
    const ended = drive(made, opened(made), (state) => {
      stages.add(state.cards[state.questStage ?? ""]?.code ?? "");
      if (state.cards[state.questStage ?? ""]?.code === "307098") refilled = state.cards[idOf(state, "307053")]?.resources ?? -1;
      return false;
    }).state;
    expect([...stages]).toEqual(["307097", "307098"]);
    expect(refilled).toBe(5);
    expect(ended.lost).toBe(false);
    expect(ended.stageCleared).toBe(true);
    expect(ended.round).toBeGreaterThanOrEqual(5);
    expect(ended.activeLocation).toBe(idOf(ended, "307049"));
  });
});
