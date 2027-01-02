// Rules: rr.cancel, rr.cost, rr.effects, faq.cancel-encounter-card (data/rules/entries.json); ledger lines 41010:A:1, 141079:A:2.
//
// "While The Eaves of Mirkwood is the active location, encounter card effects cannot be canceled." The table holds the flag
// `encounterUncancelable` while it is: no cancel Response is offered against a When Revealed or Shadow effect (A Test of Will, Hasty Stroke) or the whole revealed card (The Master Ring), while a Response that does not cancel is, and the
// paid cancel an encounter card's own Forced effect offers (141077:A:2) is not offered either.
import type { Effect } from "../../../catalog/boundary.ts";
import { printedOf } from "../../core/printed.ts";
import type { GameEvent, ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { flagged, updateCard } from "../../core/state.ts";
import { holds } from "../../interpret/conditions.ts";
import { readyNamedCard } from "../../interpret/restrictions.ts";
import { effectsOf } from "../../windows/listen.ts";
import { sharkeyBarred } from "../alep-standalone/sharkey-cancel.ts";

export function encounterUncancelable(state: ScenarioState): boolean {
  return flagged(state, "table", "encounterUncancelable");
}

// Whether the effect cancels an effect or a card when it resolves (rr.cancel); a cancel of damage is its own verb.
function holdsCancel(effect: Effect): boolean {
  return effect.instructions.some((instruction) => instruction.verb === "CancelEffect");
}

// The card whose When Revealed effects an offer would cancel: the event is a reveal and the effect holds a CancelEffect (rr.cancel). Undefined for any other offer.
export function cancelsReveal(state: ScenarioState, event: GameEvent, effect: Effect): string | undefined {
  if (event.trigger !== "encounterRevealed" && event.trigger !== "whenRevealedPending") return undefined;
  if (!holdsCancel(effect)) return undefined;
  const subject = event.subject ?? event.cardId;
  return subject && state.cards[subject] ? subject : undefined;
}

// Whether the price of a cancel makes the When Revealed effects it would cancel uncancelable: Frodo Baggins exhausts The One Ring to cancel (141001:A:1), and while it is exhausted The Ring Draws Them cannot be canceled (141079:A:2),
// so he can never cancel it ("The One Ring is exhausted when you resolve Frodo's ability", ruling 3.280). Only an Exhaust the effect itself makes is read, not one in its cost: The Master Ring's, the one such cancel, is for no saga game (vom.the-one-ring), where the burden is.
// An effect that is uncancelable before the price is paid is left to the cancel itself.
export function forbiddenByPrice(state: ScenarioState, event: GameEvent, effect: Effect, seat: number, ctx: ReduceContext): boolean {
  const revealed = cancelsReveal(state, event, effect);
  if (!revealed) return false;
  const barring = effectsOf(ctx, state.cards[revealed]?.code ?? "").flatMap((record) => (record.timing === "whenRevealed" && record.uncancelable ? [record.uncancelable] : []));
  if (barring.length === 0) return false;
  let paid = state;
  for (const instruction of effect.instructions) {
    if (instruction.verb !== "Exhaust" || (instruction.target?.kind !== "byCode" && instruction.target?.kind !== "byName")) continue;
    const spent = readyNamedCard(paid, ctx, instruction.target, null, seat);
    if (spent) paid = updateCard(paid, spent.id, { exhausted: true });
  }
  const scope = { actor: event.seat ?? state.firstPlayer, sourceId: revealed, returned: 0 };
  return paid !== state && barring.some((condition) => !holds(state, condition, scope, ctx) && holds(paid, condition, scope, ctx));
}

// Whether an offer in this window is barred: a Response that cancels the effect of an encounter card about to resolve (CancelEffect) is not
// offered in the When Revealed or Shadow window. The window itself stays: a Response that only reacts (Round Shield's Defense) is still offered.
export function cancelBarred(state: ScenarioState, event: GameEvent, effect: Effect, ctx?: ReduceContext): boolean {
  const cancels = holdsCancel(effect);
  if (cancels && ctx != null && (treacheryBarred(state, event, ctx) || sharkeyBarred(state, event, ctx))) return true;
  // The Beast of Taur-nu-Fuin's own shadow cards cannot be canceled (50916:A:1): the enemy of the attack in progress holds the flag.
  if (event.trigger === "shadowPending" && cancels && flagged(state, state.pendingAttack?.enemyId ?? "", "shadowsUncancelable")) return true;
  // While Chieftain of the Pit is in play no shadow effect can be canceled, whoever's enemy it is on (51348:A:2).
  if (event.trigger === "shadowPending" && cancels && flagged(state, "table", "allShadowsUncancelable")) return true;
  // The card SearchTopReveal revealed (51003:A:1): its When Revealed effects cannot be canceled.
  if (event.trigger === "whenRevealedPending" && cancels && flagged(state, event.subject ?? event.cardId ?? "", "revealUncancelable")) return true;
  // "Encounter card effects cannot be canceled" bars the cancel of the whole card too (faq.cancel-encounter-card, the Master Ring's Response to the reveal; Captured Tower, 22018:A:1).
  return (event.trigger === "whenRevealedPending" || event.trigger === "shadowPending" || event.trigger === "encounterRevealed") && encounterUncancelable(state) && cancels;
}

// rr.cancel: "further abilities (including cancels) cannot be initiated in reference to the canceled effect". So what was offered beside the cancel is no longer usable once it is used, whoever holds it:
// - a whole revealed card canceled: every offer that answers its reveal, a cancel or not ("Effects that would have triggered in response to the canceled encounter card being revealed cannot be triggered", faq.cancel-encounter-card: Strider's Path 02009, Merry 10001);
// - a shadow effect canceled: every offer that answers the effect, Round Shield's too (faq.cancel-encounter-effect: "as if that encounter effect was never triggered");
// - the When Revealed effects canceled, or all the damage: a second cancel (A Test of Will, Honour Guard). The card was still revealed, so a Response to its reveal stays.
// Nor is one that acts on a revealed card that was destroyed or explored as it was revealed (as-revealed.ts): nothing of it is left to cancel, to travel to or to give surge (Fatty Bolger 301001, Strider's Path 02009, Gavin 301011).
export function alreadyCanceled(state: ScenarioState, event: GameEvent | undefined, effect: Effect): boolean {
  if (!event) return false;
  const cancels = holdsCancel(effect);
  switch (event.trigger) {
    case "encounterRevealed": {
      const reveal = state.stack.findLast((frame) => frame.cardId === event.subject && frame.data.kind === "reveal")?.data;
      if (reveal?.kind !== "reveal") return false;
      if (reveal.canceled) return true;
      return reveal.defeated === true && (cancels || effect.instructions.some((instruction) => instruction.verb === "DiscardCanceled" || ("target" in instruction && instruction.target === "subject")));
    }
    case "whenRevealedPending": {
      // The frame of the effects this window is about, the innermost of the card's: a cancel of the event that was canceling them (Fire-filled Trench) or one replaced (The Bones) leaves it as it was.
      const effects = state.stack.findLast((frame) => frame.cardId === event.subject && frame.frame === "whenRevealed")?.data;
      return cancels && effects?.kind === "effect" && effects.canceled;
    }
    case "shadowPending":
      return state.pendingAttack?.shadowCanceled === true;
    case "damageDealt":
      // What is left of the damage is the event's amount, lowered by each cancel and redirect (families/defense/damage.ts).
      return (event.amount ?? 0) <= 0 && effect.instructions.some((instruction) => instruction.verb === "CancelDamage" || instruction.verb === "RedirectDamage");
    default:
      return false;
  }
}

// "Treachery card effects cannot be canceled" (903409:B:3): while the table holds `treacheryUncancelable`, no Response cancels the When Revealed or the Shadow effect of a treachery card; the whole card's reveal can still be canceled (faq.cancel-encounter-card).
function treacheryBarred(state: ScenarioState, event: GameEvent, ctx: ReduceContext): boolean {
  if (!flagged(state, "table", "treacheryUncancelable")) return false;
  const id = event.trigger === "whenRevealedPending" ? (event.subject ?? event.cardId) : event.trigger === "shadowPending" ? state.cards[state.pendingAttack?.enemyId ?? ""]?.shadowId : null;
  return id != null && printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "treachery";
}

// A Response or the effect itself canceled the When Revealed effects of the card the reveal frame under it is staging: the reveal remembers it, so "after a 'when revealed' effect resolves" is not heard for the card (`notCanceled`, 301007:A:2).
export function noteRevealCanceled(state: ScenarioState, effectFrameIndex: number): ScenarioState {
  const effect = state.stack[effectFrameIndex];
  const below = state.stack[effectFrameIndex - 1];
  if (effect?.frame !== "whenRevealed" || below?.data.kind !== "reveal" || below.cardId !== effect.cardId) return state;
  return { ...state, stack: state.stack.map((entry, at) => (at === effectFrameIndex - 1 && entry.data.kind === "reveal" ? { ...entry, data: { ...entry.data, effectCanceled: true as const } } : entry)) };
}
