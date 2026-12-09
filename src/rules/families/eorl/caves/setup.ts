// Rules: alep.caves-map-setup (data/rules/entries.json); ledger line 304142:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, The Caves Map). Setup steps 1 to 3 of the map: the twelve caves are shuffled and dealt faceup in a grid of 4 by 3 (1);
// starting with the first player, the players take turns to swap two adjacent caves or to pass, up to 6 swaps in all, ending when every player has passed in a row (2); then every cave must be reachable from the top-left cave through connected
// caves only, else every player raises their threat by 1 and the caves are dealt again, with no limit (2); each player puts a token on the top-left cave and Helm's token goes on the bottom-right cave, which is no move (3).
// The verb is run again after each answer (`focus.chosen`); the swaps made and the passes in a row are kept in `caves.setup` meanwhile.
import { currentCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import { shuffleIds } from "../../../core/seed.ts";
import { livingSeats, type ScenarioState } from "../../../core/state.ts";
import { raiseThreat } from "../../../core/threat-dial.ts";
import { moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import type { Focus } from "../../index.ts";
import { allReachable, neighbors, swapCells } from "./map.ts";
import type { CavesState } from "./types.ts";

/** The most swaps the players make in the Setup (alep.caves-map-setup). */
export const MAX_SWAPS = 6;

const PASS = "pass";

/** The option id of a swap of two caves and the two caves it names. */
export const swapOption = (a: string, b: string): string => `swap:${a}:${b}`;
const swapOf = (option: string): [string, string] | null => {
  const [kind, a, b] = option.split(":");
  return kind === "swap" && a && b ? [a, b] : null;
};

/** The adjacent pairs of the grid, each once: the options of a swap turn. */
export function adjacentPairs(caves: CavesState): [string, string][] {
  return caves.cells.flatMap((id) => neighbors(caves, id).filter((other) => id < other).map((other): [string, string] => [id, other]));
}

// The caves of the dealt scenario, in the order of the pile: the cards of type cave that wait set aside.
function dealCaves(state: ScenarioState, ctx: ReduceContext): string[] {
  return Object.values(state.cards).filter((card) => card.zone === "setAside" && printedOf(ctx.cards, card.code).type === "cave").map((card) => card.id);
}

// The twelve caves shuffled by the game's seed and laid out faceup in the grid, a swap round about to start.
function deal(state: ScenarioState, ids: readonly string[]): ScenarioState {
  const shuffled = shuffleIds(ids, state.seed, state.seedCursor);
  let next: ScenarioState = { ...state, seedCursor: shuffled.cursor };
  for (const id of shuffled.ids) next = moveCard(next, id, { zone: "cavesMap" });
  const prior = next.caves;
  return { ...next, caves: { cells: shuffled.ids, at: prior?.at ?? [], helm: null, movedIn: Array.from({ length: next.seatCount }, () => 0), horn: null, setup: { swaps: 0, passes: 0, turn: 0 } } };
}

/** The tokens: each living seat's on the top-left cave, Helm's on the bottom-right one. No move is recorded and no event is queued (step 3). */
function placeTokens(state: ScenarioState): ScenarioState {
  const caves = state.caves;
  if (!caves) return state;
  const at = Array.from({ length: state.seatCount }, (_, seat) => (state.seats[seat]?.eliminated ? null : (caves.cells[0] ?? null)));
  const { setup: _setup, ...rest } = caves;
  return { ...state, caves: { ...rest, at, helm: caves.cells.at(-1) ?? null } };
}

/**
 * SetUpCavesMap: deals the map, asks each player in turn from the first player for a swap or a pass, tests that every cave is reachable (every player's threat +1 and a new deal when not), then places the tokens.
 * A `focus.chosen` is the answer to the question this run asked: `swap:<cave id>:<cave id>` or `pass`.
 */
export function setUpCavesMap(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  if (next.caves && !next.caves.setup) return next;
  const ids = next.caves ? next.caves.cells : dealCaves(next, ctx);
  if (ids.length === 0) return state;
  if (!next.caves?.setup) next = deal(next, ids);
  let chosen = focus.chosen;
  const order = livingSeats(next);
  for (let guard = 0; guard < 400; guard += 1) {
    const caves = next.caves;
    const setup = caves?.setup;
    if (!caves || !setup) return next;
    if (chosen != null) {
      const pair = swapOf(chosen);
      const turn = setup.turn + 1;
      if (pair && adjacentPairs(caves).some(([a, b]) => (a === pair[0] && b === pair[1]) || (a === pair[1] && b === pair[0]))) next = { ...next, caves: { ...swapCells(caves, pair[0], pair[1]), setup: { swaps: setup.swaps + 1, passes: 0, turn } } };
      else next = { ...next, caves: { ...caves, setup: { ...setup, passes: setup.passes + 1, turn } } };
      chosen = undefined;
      continue;
    }
    if (setup.swaps < MAX_SWAPS && setup.passes < order.length) {
      const seat = order[setup.turn % order.length] ?? focus.seat;
      const options = [...adjacentPairs(caves).map(([a, b]) => swapOption(a, b)), PASS];
      return askTarget(next, { instruction: { verb: "SetUpCavesMap" }, seat, chosen: null, cause: currentCause(steps, ruleCause("alep.caves-map-setup")) }, options);
    }
    if (allReachable(next, ctx.cards)) return placeTokens(next);
    for (const seat of order) next = raiseThreat(next, seat, 1, steps, ruleCause("alep.caves-map-setup"));
    next = deal(next, caves.cells);
  }
  return next;
}
