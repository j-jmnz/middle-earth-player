// Rules: rr.guarded, rr.objective-cards, rr.in-play-and-out-of-play, rr.active-location, rr.engaged (data/rules/entries.json); ledger lines 22135:A:1, 22121:A:1, 22121:A:2, 22122:A:1, 22122:A:2, 22123:A:1, 22123:A:2 (docs/scenarios/vengeance-of-mordor/the-land-of-sorrow.md, Readings).
// The Camps of The Land of Sorrow: the Setup attaches a random Captive objective-ally to each Camp as a guarded objective and lays a random Warden enemy faceup under it, out of play; the Camp's Forced effects bring the Warden into play when it becomes the active
// location and give the first player the Captive when it is explored.
import type { Instruction, InstructionOf } from "../../../catalog/boundary.ts";

import { drawRandomSetAside } from "../../core/set-aside-draw.ts";
import { printedOf } from "../../core/printed.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import { cardsUnder, moveCard, unhost } from "../../core/zones.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { moveEncounter, pushPicked } from "../encounter/moves.ts";
import { guardWith } from "../objectives/guard.ts";
import type { Focus } from "../index.ts";
import { compareIds, compareText } from "../../core/compare.ts";

type Verb<Name extends Instruction["verb"]> = InstructionOf<Name>;

/** The Camp locations in the staging area, in code order: the order the Setup deals its random cards in. */
function campsInOrder(state: ScenarioState, ctx: ReduceContext): string[] {
  const camps = state.staging.filter((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").traits.includes("Camp"));
  return camps.sort((left, right) => compareText(state.cards[left]?.code ?? "", state.cards[right]?.code ?? "") || compareIds(left, right));
}

/** One random set-aside card with one of the codes for each Camp, in Camp order, by the game seed (one step each); `place` puts it where the Camp keeps it. A Camp with no card left to draw gets none. */
function dealToCamps(state: ScenarioState, codes: readonly string[], ctx: ReduceContext, place: (next: ScenarioState, drawn: string, campId: string) => ScenarioState): ScenarioState {
  let next = state;
  for (const campId of campsInOrder(state, ctx)) {
    const drawn = drawRandomSetAside(next, (id) => codes.includes(next.cards[id]?.code ?? ""));
    if (!drawn) break;
    next = place({ ...next, seedCursor: next.seedCursor + 1 }, drawn, campId);
  }
  return next;
}

/** AttachRandomCaptives: each Camp guards a random Captive objective-ally, which lies faceup in the staging area, controlled by nobody, with the Camp attached to it as its guard (rr.guarded). */
export function attachRandomCaptives(state: ScenarioState, instruction: Verb<"AttachRandomCaptives">, ctx: ReduceContext): ScenarioState {
  return dealToCamps(state, instruction.codes, ctx, (next, drawn, campId) => {
    const staged = guardWith(updateCard(moveCard(next, drawn, { zone: "staging" }), drawn, { face: "up", controller: null }), campId, drawn);
    return { ...staged, modifiers: [...staged.modifiers, { instanceId: drawn, sourceId: campId, stat: "campCaptive", amount: 1, until: "endOfGame" }] };
  });
}

/** PlaceWardensUnderCamps: each Camp holds a random Warden faceup under it, out of play (rr.in-play-and-out-of-play). */
export function placeWardensUnderCamps(state: ScenarioState, instruction: Verb<"PlaceWardensUnderCamps">, ctx: ReduceContext): ScenarioState {
  return dealToCamps(state, instruction.codes, ctx, (next, drawn, campId) => updateCard(moveCard(next, drawn, { zone: "under", locationId: campId }), drawn, { face: "up", controller: null }));
}

/** ReleaseWarden: the enemy under the source Camp enters play, in the staging area or engaged with the first player, and becomes the picked card; nothing is revealed (no When Revealed, no Surge). Nothing happens with none under the Camp. */
export function releaseWarden(state: ScenarioState, instruction: Verb<"ReleaseWarden">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const warden = (focus.sourceId ? cardsUnder(state, focus.sourceId) : []).find((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "enemy");
  if (!warden) return state;
  const seat = instruction.to === "engaged" ? state.firstPlayer : focus.seat;
  if (focus.sourceId) steps.push({ kind: "captive", event: "released", cardId: warden, hostId: focus.sourceId, seat: null });
  return pushPicked(moveEncounter(state, warden, instruction.to, seat, ctx, steps), warden);
}

/** FreeCampCaptive: the objective-ally the source Camp guarded (the Captive that holds `campCaptive` from it: the Camp is explored and in the victory display when its Forced effect resolves) joins the first player's play area, faceup and ready. Nothing happens when it guarded none. */
export function freeCampCaptive(state: ScenarioState, focus: Focus, steps: EngineStep[]): ScenarioState {
  const held = state.modifiers.find((modifier) => modifier.stat === "campCaptive" && modifier.sourceId === focus.sourceId);
  const captive = held ? state.cards[held.instanceId] : undefined;
  if (!held || !captive || captive.zone !== "staging") return state;
  const freed = { ...state, modifiers: state.modifiers.filter((modifier) => modifier !== held) };
  steps.push({ kind: "captive", event: "free", cardId: captive.id, hostId: held.sourceId, seat: state.firstPlayer });
  return updateCard(moveCard(captive.host ? unhost(freed, captive.id) : freed, captive.id, { zone: "play", seat: state.firstPlayer }), captive.id, { face: "up", exhausted: false });
}
