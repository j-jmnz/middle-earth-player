import { describe, expect, it } from "vitest";

import { idOf, run, send, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { settle } from "../../../engine/machine.ts";
import { pushCardEffects } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { allReachable } from "./map.ts";
import { MAX_SWAPS } from "./setup.ts";

// Rules: alep.caves-map-setup, alep.clues, alep.hard-mode-the-glittering-caves; ledger line 304142:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, The Caves Map, Clues and the Clue deck).
const CAVES = Array.from({ length: 12 }, (_, at) => String(304130 + at));
const CLUES = Array.from({ length: 12 }, (_, at) => String(304118 + at));
// The Setup record of the first stage runs in a frame, which the questions of the map need; the state returned is the one at the first question.
const setup = (made: { ctx: ReduceContext }, state: ScenarioState, steps: EngineStep[] = []): ScenarioState => {
  const id = idOf(state, "304142");
  const pushed = pushCardEffects(state, "setup", id, state.firstPlayer, false, made.ctx.effects.filter((effect) => effect.cardCode === "304142" && effect.timing === "setup"), made.ctx, steps);
  return settle({ ...pushed, window: null, mode: "stopped" }, made.ctx, steps);
};
const open = (layout: Record<string, unknown> = {}) => {
  const made = tableFromLayout("the-glittering-caves", { stage: "304142", setAside: [...CAVES, ...CLUES], ...layout } as never);
  return { made, state: { ...made.state, window: null, mode: "stopped" } as ScenarioState };
};

// Answers every question of the Setup with `pick`, the first option by default, until none is open.
function answerAll(made: { ctx: never }, from: ScenarioState, pick: (state: ScenarioState) => string): { state: ScenarioState; asked: string[] } {
  let current = { state: from, steps: [] as never[] };
  const asked: string[] = [];
  for (let guard = 0; guard < 80 && current.state.window?.kind === "choose"; guard += 1) {
    const option = pick(current.state);
    asked.push(option);
    current = send(current as never, { type: "Choose", optionId: option }, made.ctx) as never;
  }
  return { state: current.state, asked };
}

describe("SetUpCavesMap", () => {
  it("deals the twelve caves faceup in the grid and asks the first player for a swap or a pass", () => {
    const { made, state } = open({ seats: 2, firstPlayer: 1 });
    const done = setup(made, state);
    expect(done.caves?.cells).toHaveLength(12);
    expect(done.caves?.cells.every((id) => done.cards[id]?.zone === "cavesMap")).toBe(true);
    expect(done.window?.kind).toBe("choose");
    if (done.window?.kind !== "choose") return;
    expect(done.window.seat).toBe(1);
    expect(done.window.options).toContain("pass");
    expect(done.window.options.filter((option) => option.startsWith("swap:"))).toHaveLength(17);
  });

  it("ends when every player has passed in a row, and swaps count to 6", () => {
    const { made, state } = open({ seats: 2 });
    const first = setup(made, state);
    const seats: number[] = [];
    let current = first;
    // Both pass: the map is dealt, the turns stop at the second pass (when the map is reachable) or the threat loop deals again.
    for (let guard = 0; guard < 40 && current.window?.kind === "choose"; guard += 1) {
      seats.push(current.window.seat);
      current = send({ state: current, steps: [] }, { type: "Choose", optionId: "pass" }, made.ctx).state;
    }
    expect(seats.slice(0, 2)).toEqual([0, 1]);
    expect(current.caves?.setup).toBeUndefined();
    expect(allReachable(current, made.cards)).toBe(true);
    expect(MAX_SWAPS).toBe(6);
  });

  it("raises every player's threat by 1 for each map that does not connect, and deals again", () => {
    const { made, state } = open({ seats: 2 });
    const before = state.seats.map((seat) => seat.threat);
    const first = setup(made, state);
    const done = answerAll(made as never, first, () => "pass").state;
    const raised = done.seats.map((seat, at) => seat.threat - (before[at] ?? 0));
    expect(raised[0]).toBe(raised[1]);
    expect(allReachable(done, made.cards)).toBe(true);
  });

  it("places each token on the top-left cave and Helm's on the bottom-right cave, with no move", () => {
    const { made, state } = open({ seats: 2 });
    const done = answerAll(made as never, setup(made, state), () => "pass").state;
    const cells = done.caves!.cells;
    expect(done.caves?.at).toEqual([cells[0], cells[0]]);
    expect(done.caves?.helm).toBe(cells[11]);
    expect(done.modifiers.filter((modifier) => modifier.stat === "movedThisRound")).toHaveLength(0);
  });

  it("swaps two adjacent caves when a player chooses a swap, and the grid changes alone", () => {
    const { made, state } = open();
    const first = setup(made, state);
    const before = first.caves!.cells;
    if (first.window?.kind !== "choose") throw new Error("no window");
    const swap = first.window.options.find((option) => option.startsWith("swap:")) ?? "";
    const [, a, b] = swap.split(":");
    const next = send({ state: first, steps: [] }, { type: "Choose", optionId: swap }, made.ctx).state;
    const after = next.caves?.cells ?? [];
    expect(next.caves?.setup?.swaps).toBe(1);
    expect(after.indexOf(a!)).toBe(before.indexOf(b!));
    expect(after.indexOf(b!)).toBe(before.indexOf(a!));
  });
});

describe("SetUpClues", () => {
  const laid = (seats: 1 | 2) => {
    const made = tableFromLayout("the-glittering-caves", { stage: "304142", seats, setAside: CLUES, caves: {} } as never);
    return { made, state: { ...made.state, window: null, mode: "stopped" } as ScenarioState };
  };
  const clues = (made: { ctx: ReduceContext }, state: ScenarioState): ScenarioState => run(made, state, { verb: "SetUpClues" } as never);
  const count = (state: ScenarioState, zone: string): number => Object.values(state.cards).filter((card) => card.zone === zone && CLUES.includes(card.code)).length;

  it("removes the bottom card, attaches 2 clues for each player and shuffles the rest into the encounter deck", () => {
    const { made, state } = laid(2);
    const deckBefore = state.encounterDeck.length;
    const done = clues(made, state);
    expect(count(done, "removed")).toBe(1);
    expect(count(done, "under")).toBe(4);
    expect(done.encounterDeck.length - deckBefore).toBe(7);
    const under = Object.values(done.cards).filter((card) => card.zone === "under" && CLUES.includes(card.code));
    expect(under.every((card) => card.face === "down" && done.caves?.cells.includes(card.host ?? ""))).toBe(true);
    expect(new Set(under.map((card) => card.host)).size).toBe(4);
  });

  it("puts a damage token on each cave named by a clue shuffled into the encounter deck, so 1 + 2 per player stay undamaged", () => {
    const { made, state } = laid(1);
    const done = clues(made, state);
    const caves = done.caves!.cells.map((id) => done.cards[id]!);
    expect(caves.filter((card) => card.damage === 0)).toHaveLength(3);
    expect(caves.filter((card) => card.damage > 0)).toHaveLength(9);
    expect(count(done, "under")).toBe(2);
  });

  it("looks at the top 10 cards in hard mode, so 10 clues are attached and 1 is shuffled in", () => {
    const { made, state } = laid(1);
    const hard = { ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "cavesHardMode", amount: 1, until: "endOfGame" }] } as ScenarioState;
    const done = clues(made, hard);
    expect(count(done, "under")).toBe(10);
    expect(done.caves!.cells.filter((id) => done.cards[id]!.damage === 0)).toHaveLength(11);
    expect(idOf(done, "304130")).toBeTruthy();
  });
});

describe("The Setup record of the first stage", () => {
  it("sets up the map, then the Clue deck, in one frame", () => {
    const { made, state } = open({ seats: 1 });
    const done = answerAll(made as never, setup(made, state), () => "pass").state;
    expect(done.caves?.setup).toBeUndefined();
    expect(Object.values(done.cards).filter((card) => card.zone === "under" && CLUES.includes(card.code))).toHaveLength(2);
    expect(Object.values(done.cards).filter((card) => card.zone === "removed" && CLUES.includes(card.code))).toHaveLength(1);
  });
});
