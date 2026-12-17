// Rules: rr.the-word-choose (data/rules/entries.json); ledger line 500012:A:1 (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md, Card readings). DiscardMostAttachments: "discard all attachments from the hero they control with the most attachments" (the player picks among those tied).
import type { InstructionOf } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { releaseAttachments } from "../../core/keywords.ts";
import { updateCard, type ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { askTarget } from "../../windows/choices.ts";
import { effectData } from "../encounter/moves.ts";
import type { Focus } from "../index.ts";

/** The heroes the acting player controls with the most attachments (at least 1) lose all of them; the player chooses among the heroes tied. With no attachment on any hero nothing happens. */
export function discardMostAttachments(state: ScenarioState, instruction: InstructionOf<"DiscardMostAttachments">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const heroes = pickCandidates(state, { type: "hero", control: "you" }, focus.seat, [], focus.sourceId ?? null, ctx);
  const most = Math.max(0, ...heroes.map((id) => state.cards[id]?.attachments.length ?? 0));
  const tied = heroes.filter((id) => (state.cards[id]?.attachments.length ?? 0) === most);
  if (most === 0 || tied.length === 0) return state;
  if (focus.chosen == null && tied.length > 1 && effectData(state)) return askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, tied);
  const hero = focus.chosen != null && tied.includes(focus.chosen) ? focus.chosen : tied[0];
  return hero ? releaseAttachments(state, hero, ctx.cards, steps) : state;
}

/** Every hero the acting player controls loses all its resource tokens. */
export function discardAllHeroResources(state: ScenarioState, focus: Focus, ctx: ReduceContext): ScenarioState {
  return pickCandidates(state, { type: "hero", control: "you" }, focus.seat, [], focus.sourceId ?? null, ctx).reduce((next, id) => (next.cards[id] && next.cards[id].resources > 0 ? updateCard(next, id, { resources: 0 }) : next), state);
}
