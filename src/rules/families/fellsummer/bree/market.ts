// Rules: rr.cost (data/rules/entries.json); ledger line 308013:A:1. Control the Market: "increase the cost to play that card by 1", taken after the play as 1 more resource that could have paid it (docs/scenarios/fell-summer/strange-news-in-bree.md).
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { printedOf, spherePays, type PrintedCard } from "../../../core/printed.ts";
import { updateCard, type ScenarioState } from "../../../core/state.ts";
import type { Focus } from "../../../interpret/family-manifest.ts";
import { askTarget } from "../../../windows/choices.ts";

/** The seat's heroes who could pay 1 resource more for the card. */
export function morePayers(state: ScenarioState, seat: number, cardId: string | null | undefined, cards: ReadonlyMap<string, PrintedCard>): string[] {
  const card = cardId ? state.cards[cardId] : undefined;
  if (!card) return [];
  const sphere = printedOf(cards, card.code).sphere;
  return (state.seats[seat]?.heroes ?? []).filter((id) => {
    const hero = state.cards[id];
    return hero != null && hero.resources > 0 && spherePays(printedOf(cards, hero.code).sphere, sphere);
  });
}

/** BreeMarketPay: the actor spends 1 resource more, choosing the hero when more than one could pay. */
export function marketPay(state: ScenarioState, instruction: InstructionOf<"BreeMarketPay">, focus: Focus, subject: string | null | undefined, cards: ReadonlyMap<string, PrintedCard>): ScenarioState {
  const options = morePayers(state, focus.seat, subject, cards);
  const chosen = focus.chosen ?? (options.length === 1 ? options[0] : undefined);
  if (chosen) return updateCard(state, chosen, { resources: Math.max(0, (state.cards[chosen]?.resources ?? 0) - 1) });
  return options.length === 0 ? state : askTarget(state, { instruction, seat: focus.seat, chosen: null }, options);
}
