// Rules: rm.scour (data/rules/entries.json); ledger lines 08122:B:2, 08123:A:1, 08123:B:2, 08133:A:1, 08134:A:1. The Scour keyword does nothing alone: a card tells the players to trigger a scour effect, and each card in the scope resolves the effect that follows its keyword, the record that hears `scour`.
import type { Effect, Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { CardInstance } from "../../core/state-types.ts";
import { distinctChoices, inPlay } from "../../core/state.ts";
import { pushCardEffects, pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { askTarget } from "../../windows/choices.ts";
import { effectData } from "../encounter/moves.ts";
import { effectsOfCard } from "../misc/text.ts";
import type { Focus } from "../index.ts";
import { compareIds } from "../../core/compare.ts";

type Scour = Extract<Instruction, { verb: "TriggerScour" }>;

/** The records of a card that are its scour effect (the effect that follows the Scour keyword). */
export function scourEffects(state: ScenarioState, id: string, ctx: ReduceContext): readonly Effect[] {
  const card = state.cards[id];
  return card ? effectsOfCard(state, ctx, card).filter((effect) => effect.trigger === "scour") : [];
}

/** The cards that have a scour effect in the scope, in the order they entered play (`inPlay`), or the one nearest the top of the encounter discard pile (`topmostDiscard`, the card discarded last). */
export function scourCards(state: ScenarioState, scope: Scour["scope"], ctx: ReduceContext): string[] {
  if (scope === "topmostDiscard") {
    const top = [...state.encounterDiscard].reverse().find((id) => scourEffects(state, id, ctx).length > 0);
    return top ? [top] : [];
  }
  return Object.values(state.cards)
    .filter((card) => inPlay(card.zone) && scourEffects(state, card.id, ctx).length > 0)
    .sort((left, right) => left.enteredPlay - right.enteredPlay || compareIds(left.id, right.id))
    .map((card) => card.id);
}

/** A card that left its scope since the set was fixed no longer resolves: out of play (under another card, in a discard pile) for `inPlay`, out of the encounter discard pile for `topmostDiscard`. A card that moved inside play stays. */
function stillInScope(state: ScenarioState, id: string, scope: Scour["scope"]): boolean {
  const zone = state.cards[id]?.zone;
  return zone != null && (scope === "inPlay" ? inPlay(zone) : zone === "encounterDiscard");
}

/** Two copies of one title lie alike when nothing on the table tells them apart: the same place, holder, host, damage, progress, resources, face and shadow cards, both ready or both exhausted, no attachments, and no effect of a card (a lasting modifier) aimed at either. A constant effect's modifier (`origin`) is rebuilt from the card's own record and tells nothing. */
function liesAlike(state: ScenarioState, held: CardInstance, card: CardInstance): boolean {
  const aimed = (id: string) => state.modifiers.some((modifier) => modifier.instanceId === id && modifier.origin == null);
  return (
    held.code === card.code && held.zone === card.zone && held.controller === card.controller && held.host === card.host && held.damage === card.damage && held.progress === card.progress && held.resources === card.resources &&
    held.exhausted === card.exhausted && held.face === card.face && held.shadowId === card.shadowId && (held.extraShadowIds ?? []).join() === (card.extraShadowIds ?? []).join() &&
    held.attachments.length === 0 && card.attachments.length === 0 && !aimed(held.id) && !aimed(card.id)
  );
}

/** The cards the first player picks among: copies that lie alike are one choice, as two Ancient Foundations in the staging area are; the oldest one stands for both. Copies that differ stay apart. */
function scourOptions(state: ScenarioState, ids: readonly string[]): string[] {
  const kept: string[] = [];
  for (const id of distinctChoices(state, ids)) {
    const card = state.cards[id];
    if (card && !kept.some((other) => { const held = state.cards[other]; return held != null && liesAlike(state, held, card); })) kept.push(id);
  }
  return kept;
}

/** What a keyword resolved card by card is: the instruction that carries on with the cards left, the effects of one card, the player who resolves it, and the frame's record id when none is running. */
export type EachCard = {
  readonly instruction: (rest: readonly string[]) => Instruction;
  readonly effects: (state: ScenarioState, id: string) => readonly Effect[];
  readonly actor: (state: ScenarioState, id: string) => number;
  readonly fallbackId: string;
};

/**
 * The effects of each card of `left`, one after the other: the first player chooses which resolves next: one pick for each card in play (asked whenever two or more choices are left: each card in play is its own choice, except copies that lie alike, which are one). The chosen card's effect runs in a frame of its own with the card
 * as its source, wherever the card lies; a frame under it carries on with the cards left, so the effects resolve one after the other, each before the effect that follows the trigger. Also used by Sundown on the Shire's Fowl (fellsummer/sundown/time.ts).
 */
export function resolveEach(state: ScenarioState, left: readonly string[], each: EachCard, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (left.length === 0) return state;
  const options = scourOptions(state, left);
  const chosen = focus.chosen != null && left.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (chosen == null) return askTarget(state, { instruction: each.instruction(left), seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  const rest = left.filter((id) => id !== chosen);
  let next = state;
  if (rest.length > 0) {
    const effectId = effectData(state)?.effectId ?? each.fallbackId;
    next = pushEffectFrame(next, { frame: "forced", sourceId: focus.sourceId, actor: state.firstPlayer, peril: false, effectId, instructions: [each.instruction(rest)], cancel: null, blockCancel: null, cause: currentCause(steps, UNATTRIBUTED) }, steps);
  }
  return pushCardEffects(next, "forced", chosen, each.actor(state, chosen), false, each.effects(next, chosen), ctx, steps);
}

/** TriggerScour: the set of Scour cards is fixed when the trigger starts (`remaining` carries what is left); they resolve one after the other (`resolveEach`), the first player acting. */
export function triggerScour(state: ScenarioState, instruction: Scour, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const left = (instruction.remaining ?? scourCards(state, instruction.scope, ctx)).filter((id) => stillInScope(state, id, instruction.scope) && scourEffects(state, id, ctx).length > 0);
  return resolveEach(state, left, { instruction: (rest) => ({ ...instruction, remaining: [...rest] }), effects: (current, id) => scourEffects(current, id, ctx), actor: (current) => current.firstPlayer, fallbackId: "scour" }, focus, ctx, steps);
}
