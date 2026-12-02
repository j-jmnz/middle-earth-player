// Rules: rr.refresh-phase, rr.step-7-3, rr.cost (data/rules/entries.json). Caught in a Web, 01080:A:1: "Attached hero does not ready
// during the refresh phase unless you pay 2 resources from that hero's pool."
import type { Instruction } from "../../../catalog/boundary.ts";

import { effectCause, ruleCause } from "../../core/cause.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { effectsOf } from "../../windows/listen.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, inPlay, modifierActive } from "../../core/state.ts";
import { canPayReadyDiscard } from "../nightmare/ready-discard.ts";

// The question each paying card asks: pay its price from the host's pool and ready the host, or leave it exhausted.
export function readyPaymentChoice(amount: number): Instruction {
  return {
    verb: "Choose",
    who: "actor",
    options: [
      { id: "pay", instructions: [{ verb: "DiscardResources", amount, target: "host" }, { verb: "Ready", target: "host" }] },
      { id: "skip", instructions: [] },
    ],
  };
}

// The question of a card that readies only when its controller discards from his deck (Paralyzing Fear, 903925:A:2): the pay answer discards and readies (ReadyAfterDiscard), so the controller may say no; every other ready of the hero does nothing (readyCard).
export function readyDiscardChoice(): Instruction {
  return { verb: "Choose", who: "actor", options: [{ id: "pay", instructions: [{ verb: "ReadyAfterDiscard" }] }, { id: "skip", instructions: [] }] };
}

// Before the refresh phase readies the cards (machine.ts): the controller of each exhausted card that does not ready unless
// resources are paid (`readyPayment`, the amount) and holds that many may pay them, once this phase (`readyAsked` marks that the
// players were asked). A card that pays readies now; one that does not stays exhausted, as `doesNotReady` says. Null with nobody to ask.
export function askReadyPayments(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  if (state.modifiers.some((modifier) => modifier.stat === "readyAsked" && modifierActive(state, modifier))) return null;
  const payers = Object.values(state.cards).flatMap((card) => {
    if (!inPlay(card.zone) || !card.exhausted || !flagged(state, card.id, "doesNotReady")) return [];
    const price = state.modifiers.find((modifier) => modifier.stat === "readyPayment" && modifier.instanceId === card.id && modifier.amount > 0 && modifierActive(state, modifier));
    if (price && card.resources >= price.amount) return [{ card, price, deck: false }];
    const discard = state.modifiers.find((modifier) => modifier.stat === "readyDiscards" && modifier.instanceId === card.id && modifier.amount > 0 && modifierActive(state, modifier));
    return discard && canPayReadyDiscard(state, card.id) ? [{ card, price: discard, deck: true }] : [];
  });
  if (payers.length === 0) return null;
  let next: ScenarioState = { ...state, window: null, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "readyAsked", amount: 1, until: "endOfPhase" }] };
  // The oldest card's question is asked first, so its frame is pushed last.
  for (const { card, price, deck } of [...payers].reverse()) {
    const source = next.cards[price.sourceId];
    const stat = deck ? "readyDiscards" : "readyPayment";
    const record = source ? effectsOf(ctx, source.code).find((effect) => effect.instructions.some((instruction) => instruction.verb === "ModifyStat" && instruction.stat === stat)) : undefined;
    const choose = deck ? readyDiscardChoice() : readyPaymentChoice(price.amount);
    next = pushEffectFrame(
      next,
      {
        frame: "ResolveEffect",
        sourceId: price.sourceId,
        actor: card.controller ?? next.firstPlayer,
        peril: false,
        effectId: record?.id ?? "readyPayment",
        instructions: [choose],
        cancel: null,
        blockCancel: null,
        cause: record ? effectCause(record) : ruleCause("rr.step-7-3"),
      },
      steps,
    );
  }
  return next;
}
