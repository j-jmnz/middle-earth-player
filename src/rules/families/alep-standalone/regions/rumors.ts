// Rules: alep.investigate-rumors, alep.investigate-rumors-example, alep.faq-the-nine-are-abroad-investigate-rumors (data/rules/entries.json); ledger lines 501027:A:2, 501035:A:2 to 501042:A:2, 501012:B:2. The group investigates rumors: a group with a ready character must begin; the first player
// chooses a ready character to exhaust, X cards (its highest of Willpower, Attack and Defense) are discarded from the encounter deck and the ones with a Rumor effect are set aside; the players stop when they choose. The first player then chooses one set-aside card, all of them go to the
// discard pile and the chosen card's Rumor effect resolves. `rumorChosen` is the trigger of a Rumor record: the verb runs those records in a frame of their own, so the effect is never heard as an event. The verb runs again after each answer (`focus.chosen`).
import type { Effect, InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { modifiedStat } from "../../../core/modified-stat.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlay, updateCard } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { pushCardEffects } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { exhaustCard } from "../../../interpret/player-verbs.ts";
import { reshuffleDiscard } from "../../../interpret/verbs.ts";
import { askTarget } from "../../../windows/choices.ts";
import { effectsOf } from "../../../windows/listen.ts";
import type { Focus } from "../../index.ts";

const STOP = "stop";
const EXHAUST = "exhaust:";
const RUMOR = "rumor:";
const ROUND = "alep.investigate-rumors";

/** Whether the card prints a Rumor effect (a record that hears `rumorChosen`). */
export const hasRumor = (ctx: ReduceContext, code: string): boolean => effectsOf(ctx, code).some((effect) => effect.trigger === "rumorChosen");

/** The ready heroes and allies in play: the characters a player may exhaust to investigate. */
function readyCharacters(state: ScenarioState, ctx: ReduceContext): string[] {
  return Object.values(state.cards).filter((card) => inPlay(card.zone) && !card.exhausted && card.controller != null && ["hero", "ally"].includes(printedOf(ctx.cards, card.code).type)).map((card) => card.id);
}

/** The cards the character's pass discards: the highest of its Willpower, Attack and Defense now. */
function strengthOf(state: ScenarioState, id: string, ctx: ReduceContext): number {
  const card = state.cards[id];
  return card == null ? 0 : Math.max(0, ...(["willpower", "attack", "defense"] as const).map((stat) => modifiedStat(state, card, stat, ctx.cards)));
}

/** One pass: the character exhausts and the top X cards of the encounter deck are discarded; the ones with a Rumor effect are set aside, not revealed (no When Revealed effect, surge or shadow card follows). */
function pass(state: ScenarioState, id: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const count = strengthOf(state, id, ctx);
  let next = exhaustCard(state, id);
  const aside: string[] = [...(next.regions?.aside ?? [])];
  for (let at = 0; at < count; at += 1) {
    next = reshuffleDiscard(next, steps, "rr.running-out-of-cards");
    const top = next.encounterDeck[0];
    if (!top) break;
    const rumor = hasRumor(ctx, next.cards[top]?.code ?? "");
    next = rumor ? updateCard(moveCard(next, top, { zone: "setAside" }), top, { face: "up", controller: null }) : updateCard(moveCard(next, top, { zone: "encounterDiscard" }), top, { face: "up", controller: null });
    if (rumor) aside.push(top);
  }
  const regions = next.regions;
  return regions ? { ...next, regions: { ...regions, aside, investigating: (regions.investigating ?? 0) + 1 } } : next;
}

/** The chosen card's Rumor effect resolves in a frame with the first player as its actor; every set-aside card goes to the encounter discard pile first. */
function resolve(state: ScenarioState, chosen: string | null, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const regions = state.regions;
  if (!regions) return state;
  let next: ScenarioState = state;
  for (const id of regions.aside) next = updateCard(moveCard(next, id, { zone: "encounterDiscard" }), id, { face: "up" });
  const { investigating: _done, ...rest } = regions;
  next = { ...next, regions: { ...rest, aside: [] } };
  const code = chosen ? next.cards[chosen]?.code : undefined;
  const records = code ? ctx.effects.filter((effect) => effect.cardCode === code && effect.trigger === "rumorChosen") : [];
  return chosen && records.length > 0 ? pushCardEffects(next, "ResolveEffect", chosen, next.firstPlayer, false, records, ctx, steps) : next;
}

// The cards in play whose Forced effect replaces the investigation ("When you would investigate rumors, each player draws 1 card instead", 501012:B:2): the first such card with its records, or null.
function replacements(state: ScenarioState, ctx: ReduceContext): { id: string; records: Effect[] } | null {
  for (const card of Object.values(state.cards)) {
    if (!inPlay(card.zone) && card.id !== state.questStage) continue;
    const records = ctx.effects.filter((effect) => effect.cardCode === card.code && effect.trigger === "investigationBegins");
    if (records.length > 0) return { id: card.id, records };
  }
  return null;
}

/** InvestigateRumors: see the file's header. */
export function investigateRumors(state: ScenarioState, instruction: InstructionOf<"InvestigateRumors">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (!state.regions) return state;
  const replaced = focus.chosen == null && (state.regions.investigating ?? 0) === 0 ? replacements(state, ctx) : null;
  if (replaced) return pushCardEffects(state, "ResolveEffect", replaced.id, state.firstPlayer, false, replaced.records, ctx, steps);
  const cause = currentCause(steps, ruleCause(ROUND));
  const answer = focus.chosen;
  if (answer?.startsWith(RUMOR)) return resolve(state, answer.slice(RUMOR.length), ctx, steps);
  const next = answer?.startsWith(EXHAUST) ? pass(state, answer.slice(EXHAUST.length), ctx, steps) : state;
  if (answer !== STOP) {
    const ready = readyCharacters(next, ctx);
    const begun = (next.regions?.investigating ?? 0) > 0;
    // A group with a ready character must begin: with one character and nothing yet exhausted there is nothing to choose.
    if (ready.length === 1 && !begun && ready[0]) return investigateRumors(state, instruction, { ...focus, chosen: `${EXHAUST}${ready[0]}` }, ctx, steps);
    if (ready.length > 0) return askTarget(next, { instruction, seat: next.firstPlayer, chosen: null, cause }, [...ready.map((id) => `${EXHAUST}${id}`), ...(begun ? [STOP] : [])]);
  }
  const aside = next.regions?.aside ?? [];
  if (aside.length > 1) return askTarget(next, { instruction, seat: next.firstPlayer, chosen: null, cause }, aside.map((id) => `${RUMOR}${id}`));
  return resolve(next, aside[0] ?? null, ctx, steps);
}
