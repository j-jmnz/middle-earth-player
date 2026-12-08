// Rules: rr.traits, rr.in-play-and-out-of-play (data/rules/entries.json).
//
// The sidequests family's pick filters (effect-schema-pick.ts): a Trait shared with the active location or the attacking enemy,
// the same title as another card, whether a character is committed to a side quest (the current quest) or to the main quest.
import type { PickSpec } from "../../../catalog/boundary.ts";
import { traitsOf } from "../misc/traits.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { PickContext } from "../../interpret/pick.ts";
import { printedOf } from "../../core/printed.ts";
import { restrictedAttachments } from "../../interpret/restrictions.ts";
import type { ScenarioState } from "../../core/state.ts";
import { topFrame } from "../../windows/windows.ts";
import { currentSideQuest } from "../wilderland/night-quest.ts";

// The card a `sharesTrait` (activeLocation, attackingEnemy) or `sameTitleAs` (activeLocation, picked, subject) filter compares with.
function comparedWith(state: ScenarioState, which: "activeLocation" | "attackingEnemy" | "picked" | "subject", at: PickContext): string | null {
  if (which === "picked") return at.picked?.at(-1) ?? null;
  // The answered event's card comes from the condition being read, else from the running effect (as the attack family reads it).
  if (which === "subject") {
    const data = topFrame(state)?.data;
    return at.subject ?? (data?.kind === "effect" ? (data.subject ?? null) : null);
  }
  return which === "activeLocation" ? state.activeLocation : (state.pendingAttack?.enemyId ?? state.pendingStrike?.enemyId ?? null);
}

// The victory display holds a card with the same title as this one (the `copyInVictory` condition).
export function copyInVictory(state: ScenarioState, id: string | null, ctx: ReduceContext): boolean {
  const code = id ? state.cards[id]?.code : undefined;
  if (!code) return false;
  const name = printedOf(ctx.cards, code).name;
  return state.victory.some((other) => other !== id && printedOf(ctx.cards, state.cards[other]?.code ?? code).name === name);
}

export function sidequestsPickMatches(state: ScenarioState, id: string, spec: PickSpec, at: PickContext, ctx: ReduceContext): boolean {
  if (spec.guardsSubject && !(at.subject != null && state.cards[id]?.host === at.subject)) return false;
  if (spec.sharesTrait === "activeLocation" || spec.sharesTrait === "attackingEnemy") {
    const other = comparedWith(state, spec.sharesTrait, at);
    if (!other || other === id) return false;
    const mine = traitsOf(state, id, ctx);
    if (!traitsOf(state, other, ctx).some((trait) => mine.includes(trait))) return false;
  }
  if (spec.sameTitleAs) {
    const other = comparedWith(state, spec.sameTitleAs, at);
    const instance = state.cards[id];
    const compared = other ? state.cards[other] : undefined;
    // The card the event is about counts as a copy of itself ("a copy of that ally" in a hand it was just returned to, 301005:A:2); the other readings never match the card itself.
    if (!instance || !compared || (other === id && spec.sameTitleAs !== "subject")) return false;
    if (printedOf(ctx.cards, instance.code).name !== printedOf(ctx.cards, compared.code).name) return false;
  }
  if (spec.restrictedAttachments != null && restrictedAttachments(state, id, ctx).length < spec.restrictedAttachments) return false;
  if (spec.committedTo) {
    const instance = state.cards[id];
    if (!instance?.committed) return false;
    // The characters commit to the current quest: a side quest chosen for the phase, or else the main quest (mec108.side-quests-in-play).
    if ((currentSideQuest(state) != null) !== (spec.committedTo === "sideQuest")) return false;
  }
  return true;
}
