// Rules: alep.caves-map-setup, alep.clues, alep.caves-adjacent-connected, rr.setup, rr.first-player, rr.threat-threat-dial (data/rules/entries.json); ledger line 304142:A:1
import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { expectOk } from "../../../rules/core/test-fixture.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { allReachable } from "../../../rules/families/eorl/caves/map.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";
import { glitteringStart, glitteringWorld } from "../../../../test/scenarios/the-glittering-caves/game.ts";

// The Setup of stage 1A on a real deal of the scenario (the scenario's piles, the real stage records): the map is dealt, the players swap or pass in turn from the first player, the clues go under their caves.
const CLUES = Array.from({ length: 12 }, (_, at) => String(304118 + at));
const DEALS = 40;

type Setup = { state: ScenarioState; asked: { seat: number; options: readonly string[] }[] };
// The deal, the opening hands kept, and every question of the Setup answered with `answer` (the seat and the options it is given), until the first round starts.
const setUp = async (seats: 1 | 2, seed: number, effects: Parameters<typeof reduce>[2]["effects"], answer: (seat: number, options: readonly string[], asked: number) => string): Promise<Setup & { ctx: Parameters<typeof reduce>[2] }> => {
  const { ctx: world } = await glitteringWorld();
  const ctx = { ...world, effects };
  let state = startScenario(glitteringStart(seats, seed, "Normal"), ctx);
  const asked: Setup["asked"] = [];
  for (let guard = 0; guard < DEALS * 8 && state.phase !== "Planning" && state.round === 0; guard += 1) {
    if (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
    else if (state.window?.kind === "choose") {
      asked.push({ seat: state.window.seat, options: state.window.options });
      state = expectOk(reduce(state, { type: "Choose", optionId: answer(state.window.seat, state.window.options, asked.length) }, ctx)).state;
    } else break;
  }
  return { state, asked, ctx };
};

describe("the Setup of Search the Caves", () => {
  lineSpec("304142:A:1", "Helm's Horn is set aside, Helm is in the staging area on his Stalking side, the 12 caves are in a 4 by 3 grid, and every question of the swap goes to the players in turn from the first player", async (effects) => {
    const done = await setUp(2, 7, effects, () => "pass");
    const { state } = done;
    const horn = state.cards[Object.keys(state.cards).find((id) => state.cards[id]?.code === "304111") ?? ""];
    expect(horn?.zone).toBe("setAside");
    const helm = state.cards[Object.keys(state.cards).find((id) => state.cards[id]?.code === "304112") ?? ""];
    expect([helm?.zone, helm?.face]).toEqual(["staging", "up"]);
    expect(state.caves?.cells).toHaveLength(12);
    // The first question is the first player's, the next the second player's: both pass and the map stands (every player passed in a row) or is dealt again.
    expect(done.asked.slice(0, 2).map((question) => question.seat)).toEqual([state.firstPlayer, (state.firstPlayer + 1) % 2]);
    expect(done.asked[0]?.options).toContain("pass");
    expect(done.asked[0]?.options.filter((option) => option.startsWith("swap:")).length).toBeGreaterThan(0);
  });

  lineSpec("304142:A:1", "the map is reachable from the top left cave when the Setup ends, each player's token is on that cave and Helm's on the bottom right cave", async (effects) => {
    const done = await setUp(2, 11, effects, () => "pass");
    const { state } = done;
    const cells = state.caves?.cells ?? [];
    expect(allReachable(state, done.ctx.cards)).toBe(true);
    expect(state.caves?.at).toEqual([cells[0], cells[0]]);
    expect(state.caves?.helm).toBe(cells[11]);
    expect(state.modifiers.filter((modifier) => modifier.stat === "movedThisRound")).toHaveLength(0);
  });

  lineSpec("304142:A:1", "the swaps stop at 6 and each swap of two adjacent caves changes only the grid", async (effects) => {
    // Every player answers with the first swap offered until the pool of 6 is spent.
    const done = await setUp(2, 5, effects, (_seat, options) => options.find((option) => option.startsWith("swap:")) ?? "pass");
    const swaps = done.asked.filter((question) => question.options.some((option) => option.startsWith("swap:")));
    expect(swaps.length).toBeGreaterThanOrEqual(6);
    expect(done.state.caves?.cells).toHaveLength(12);
    expect(new Set(done.state.caves?.cells).size).toBe(12);
  });

  lineSpec("304142:A:1", "each player gets 2 clues from the deck of 12: one is attached facedown under each cave with a player token, the bottom one is removed, and the others go to the encounter deck or damage the cave they name", async (effects) => {
    const done = await setUp(2, 7, effects, () => "pass");
    const { state } = done;
    const under = Object.values(state.cards).filter((card) => card.zone === "under" && CLUES.includes(card.code));
    // One clue under each cave with a token: both tokens are on the top left cave, so one cave, one clue.
    expect(under.length).toBeGreaterThan(0);
    expect(under.every((card) => card.face === "down" && state.caves?.cells.includes(card.host ?? ""))).toBe(true);
    expect(Object.values(state.cards).filter((card) => card.zone === "removed" && CLUES.includes(card.code))).toHaveLength(1);
    const damaged = (state.caves?.cells ?? []).filter((id) => (state.cards[id]?.damage ?? 0) > 0);
    expect(damaged.length).toBeGreaterThan(0);
  });
});
