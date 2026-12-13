// Rules: mec108.captured-cards, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 500027:A:2, 500027:A:3. ImprisonAlly: the acting player's ally with the highest printed cost loses its attachments and tokens and is captured underneath the source, facedown; it is rescued
// into play, ready, by `returnCapturedAlly` once the source is explored (a captured card under a card with no Capture keyword is not rescued by the engine).
import type { InstructionOf } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { releaseAttachments } from "../../core/keywords.ts";
import { printedOf } from "../../core/printed.ts";
import { updateCard, type ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { askTarget } from "../../windows/choices.ts";
import { captureAlly } from "../captured/pile.ts";
import { moveCard } from "../../core/zones.ts";
import { effectData } from "../encounter/moves.ts";
import type { Focus } from "../index.ts";

export function imprisonAlly(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const host = focus.sourceId;
  const allies = pickCandidates(state, { type: "ally", control: "you" }, focus.seat, [], host ?? null, ctx);
  const cost = (id: string): number => printedOf(ctx.cards, state.cards[id]?.code ?? "").cost ?? 0;
  const highest = Math.max(0, ...allies.map(cost));
  const tied = allies.filter((id) => cost(id) === highest);
  if (!host || tied.length === 0) return state;
  if (focus.chosen == null && tied.length > 1 && effectData(state)) return askTarget(state, { instruction: { verb: "ImprisonAlly" } as InstructionOf<"ImprisonAlly">, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, tied);
  const ally = focus.chosen != null && tied.includes(focus.chosen) ? focus.chosen : tied[0];
  if (!ally) return state;
  const bare = updateCard(releaseAttachments(state, ally, ctx.cards, steps), ally, { damage: 0, resources: 0, progress: 0, face: "down" });
  return captureAlly(bare, ally, host, ctx.cards);
}

/** ReturnCapturedAlly: each card captured under the source comes back into play under its owner, faceup and ready (500027:A:3, after The Lockholes is explored: the card is no longer in play, its id still names the captured cards). */
export function returnCapturedAlly(state: ScenarioState, focus: Focus): ScenarioState {
  const held = Object.values(state.cards).filter((card) => card.zone === "captured" && card.host === focus.sourceId && card.owner != null);
  return held.reduce((next, card) => updateCard(moveCard(next, card.id, { zone: "play", seat: card.owner ?? 0 }), card.id, { face: "up", exhausted: false, controller: card.owner ?? 0, owner: undefined }), state);
}
