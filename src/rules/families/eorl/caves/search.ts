// Rules: alep.search-this-cave, alep.clues, rr.reveal, rr.cost (data/rules/entries.json); ledger lines 304130:A:1 to 304141:A:2, 304142:B:3, 304143:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Clues and the Clue deck). "Search this cave": the clue
// attached to the cave is revealed as if the encounter deck revealed it (its full staging: When Revealed, Surge, an enemy or a location to the staging area, a treachery to the encounter discard pile), the cost before it paid first. After the clue's staging a damage token
// goes on the cave named in the corner of the clue (`searchRevealed`, called by the reveal frame once the clue's staging is done and before its Surge) and the search is announced (`caveSearched`), which the first stage hears. A cave with no clue cannot be searched.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { printedOf } from "../../../core/printed.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { updateCard, type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { startReveal } from "../../../windows/frames.ts";
import { patchTop, topFrame } from "../../../windows/windows.ts";
import { queueEvent } from "../../../windows/queue.ts";
import { pushPicked } from "../../encounter/moves.ts";
import type { Focus } from "../../index.ts";
import { cluesOn, undamagedCaves } from "./condition.ts";
import { caveOfSeat } from "./map.ts";

// The cave a record searches: the card it is on when that is a cave, else the cave the actor's token is on (a stage's or an encounter card's search).
function searched(state: ScenarioState, focus: Focus): string | null {
  const caves = state.caves;
  if (!caves) return null;
  return focus.sourceId != null && caves.cells.includes(focus.sourceId) ? focus.sourceId : caveOfSeat(state, focus.seat);
}

/** SearchThisCave: the clue on the cave is picked and revealed by the actor; nothing happens when the cave holds none. The reveal frame is marked `cave`: its staging done, the frame calls `searchRevealed` before any Surge (304142:B:3). */
export function searchThisCave(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const cave = searched(state, focus);
  const [clue] = cave ? cluesOn(state, cave) : [];
  if (!clue) return state;
  const started = startReveal(pushPicked(state, clue), focus.seat, ctx, steps, clue);
  const top = topFrame(started);
  return top?.cardId === clue && top.data.kind === "reveal" ? patchTop(started, { data: { ...top.data, cave: true } }) : started;
}

/** The staging of a clue a search revealed is done (reveal step 5, before its Surge): a damage token goes on the cave its corner names and the search is announced. The Horn names no cave, so it adds none. */
export function searchRevealed(state: ScenarioState, clueId: string, seat: number, ctx: ReduceContext): ScenarioState {
  const card = state.cards[clueId];
  const printed = card ? printedOf(ctx.cards, card.code) : undefined;
  if (!card || !printed || (printed.keywords.clueCave == null && !(printed.type === "objective" && state.caves?.horn != null))) return state;
  const named = printed.keywords.clueCave;
  const cave = named ? (state.caves?.cells ?? []).find((id) => state.cards[id]?.code === named) : undefined;
  const marked = cave ? updateCard(state, cave, { damage: (state.cards[cave]?.damage ?? 0) + 1 }) : state;
  return queueEvent(marked, { trigger: "caveSearched", seat, ...(cave ? { subject: cave } : {}) });
}

/** AttachHornToUndamaged: Helm's Horn, set aside, is attached facedown as a clue to the one undamaged cave (304143:A:1). Nothing happens when it is not set aside or no cave is the only undamaged one. */
export function attachHorn(state: ScenarioState, instruction: InstructionOf<"AttachHornToUndamaged">): ScenarioState {
  const horn = Object.values(state.cards).find((card) => card.code === instruction.code && card.zone === "setAside");
  const only = undamagedCaves(state);
  const caves = state.caves;
  const [cave] = only;
  if (!horn || !cave || only.length !== 1 || !caves) return state;
  const attached = updateCard(moveCard(state, horn.id, { zone: "under", locationId: cave }), horn.id, { face: "down" });
  return { ...attached, caves: { ...caves, horn: cave } };
}

/** RemoveProgressFromCave: the actor's cave loses `amount` progress (a cost: the records ask the `progressHere` condition first). */
export function removeProgressFromCave(state: ScenarioState, instruction: InstructionOf<"RemoveProgressFromCave">, focus: Focus): ScenarioState {
  const cave = caveOfSeat(state, focus.seat);
  const held = cave ? (state.cards[cave]?.progress ?? 0) : 0;
  return cave && held > 0 ? updateCard(state, cave, { progress: Math.max(0, held - instruction.amount) }) : state;
}
