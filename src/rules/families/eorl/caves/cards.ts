// Rules: rr.first-player, rr.shadow-effects, rr.attachment-cards, alep.caves-adjacent-connected (data/rules/entries.json); ledger lines 304115:A:1, 304121:A:2, 304127:A:1, 304129:A:2, 304129:A:3 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Helm Hammerhand and the pack's encounter cards).
// The verbs of the pack's encounter cards that work on the Caves Map or on Helm: progress on a cave, Helm's shadow cards and attacks, Twisting Paths and the swap it allows.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { livingSeats, updateCard, type ScenarioState } from "../../../core/state.ts";
import { attachTo, moveCard } from "../../../core/zones.ts";
import { hostOf } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { markSurge } from "../../../interpret/verbs.ts";
import { askTarget } from "../../../windows/choices.ts";
import { attackWith } from "../../attack/immediate.ts";
import type { Focus } from "../../index.ts";
import { caveOfSeat, neighbors, swapCells } from "./map.ts";

const helmOf = (state: ScenarioState, code: string): string | undefined => Object.values(state.cards).find((card) => card.code === code && card.zone === "staging")?.id;

/** PlaceProgressOnCave: the first player chooses 1 cave that holds no player token (Helm's token does not count) and `amount` progress is placed on it, as an encounter card's effect (so no redirect and no immunity bars it); with every cave holding a token, nothing (304115:A:1). */
export function placeProgressOnCave(state: ScenarioState, instruction: InstructionOf<"PlaceProgressOnCave">, focus: Focus, steps: EngineStep[]): ScenarioState {
  const caves = state.caves;
  if (!caves) return state;
  const marked = new Set(livingSeats(state).map((seat) => caveOfSeat(state, seat)));
  const options = caves.cells.filter((id) => !marked.has(id));
  const [only] = options;
  if (!only) return state;
  const pick = focus.chosen && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? only : undefined;
  if (!pick) return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, ruleCause("rr.first-player")) }, options);
  steps.push({ kind: "progress", targetId: pick, amount: instruction.amount, cause: currentCause(steps, ruleCause("rr.first-player")) });
  return updateCard(state, pick, { progress: (state.cards[pick]?.progress ?? 0) + instruction.amount });
}

/** DealToHelm: the source card, explored, is dealt facedown to Helm Hammerhand as a shadow card, on either side, in or out of combat (304121:A:2). It stays on him until his next attack uses it. */
export function dealToHelm(state: ScenarioState, instruction: InstructionOf<"DealToHelm">, focus: Focus): ScenarioState {
  const helm = helmOf(state, instruction.code);
  if (!helm || !focus.sourceId || !state.cards[focus.sourceId]) return state;
  return updateCard(moveCard(state, focus.sourceId, { zone: "shadow", enemyId: helm }), focus.sourceId, { face: "down" });
}

/**
 * HelmAttacks: after his move, Helm makes an immediate attack against the player at his cave with the highest threat; the first player picks among equal threats. No attack when no player is at his cave (or the attack cannot be made), and then the card
 * gains Surge (`surgeIfNone`, 304127:A:1).
 */
export function helmAttacks(state: ScenarioState, instruction: InstructionOf<"HelmAttacks">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const helm = helmOf(state, instruction.code);
  const here = livingSeats(state).filter((seat) => caveOfSeat(state, seat) != null && caveOfSeat(state, seat) === state.caves?.helm);
  const top = Math.max(...here.map((seat) => state.seats[seat]?.threat ?? 0));
  const tied = here.filter((seat) => (state.seats[seat]?.threat ?? 0) === top);
  const options = tied.map((seat) => `seat:${seat}`);
  const [only] = tied;
  const target = focus.chosen && options.includes(focus.chosen) ? Number(focus.chosen.slice(5)) : tied.length === 1 ? only : null;
  if (helm && only != null && target == null) return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, ruleCause("rr.first-player")) }, options);
  const attacked = helm && target != null ? attackWith(state, helm, ctx, steps, target) : state;
  return attacked === state && instruction.surgeIfNone === true ? markSurge(state, focus.sourceId) : attacked;
}

/** AttachToCave: the first player chooses any cave and the source card is attached to it faceup (304129:A:2). */
export function attachToCave(state: ScenarioState, instruction: InstructionOf<"AttachToCave">, focus: Focus, steps: EngineStep[]): ScenarioState {
  const options = state.caves?.cells ?? [];
  if (!focus.sourceId || options.length === 0) return state;
  if (focus.chosen && options.includes(focus.chosen)) return updateCard(attachTo(moveCard(state, focus.sourceId, { zone: "attached" }), focus.sourceId, focus.chosen), focus.sourceId, { face: "A" });
  return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, ruleCause("rr.attachment-cards")) }, options);
}

/** SwapCaves: the actor chooses a cave next to the cave the source is attached to, and the two cards trade places in the grid: the progress, damage, clues, attachments and every token stay with their cards (304129:A:2). */
export function swapCaves(state: ScenarioState, instruction: InstructionOf<"SwapCaves">, focus: Focus, steps: EngineStep[]): ScenarioState {
  const caves = state.caves;
  // The cave the card was attached to, kept in the frame when its cost (discard) took it off.
  const host = hostOf(state, focus.sourceId);
  if (!caves || !host) return state;
  const options = neighbors(caves, host);
  if (options.length === 0) return state;
  if (focus.chosen && options.includes(focus.chosen)) return { ...state, caves: swapCells(caves, host, focus.chosen) };
  return askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, ruleCause("alep.caves-adjacent-connected")) }, options);
}
