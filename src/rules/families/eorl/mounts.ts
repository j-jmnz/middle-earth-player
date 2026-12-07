// Rules: alep.vast (data/rules/entries.json). The Mount attachments a player controls: an attachment with the Mount trait on a card, and an objective Mount a hero holds (Brightmane, Flinthoof, Felaróf lie attached to the hero that claimed them).
import type { ReduceContext } from "../../interpret/interpret.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, inPlayerArea } from "../../core/state.ts";
import { traitsOf } from "../misc/traits.ts";

/** The Mount attachments the seat controls, in play. */
export function mountsOf(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  const found: string[] = [];
  for (const card of Object.values(state.cards)) {
    if (card.controller !== seat || card.host == null || !inPlayerArea(card)) continue;
    const type = printedOf(ctx.cards, card.code).type;
    if ((type === "attachment" || type === "objective") && traitsOf(state, card.id, ctx).includes("Mount")) found.push(card.id);
  }
  return found;
}

/** The cards the seat may exhaust for a vast location's Travel cost: its ready Mount attachments and its ready heroes. */
export function readyMountsOrHeroes(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  const heroes = state.seats[seat]?.heroes ?? [];
  return [...heroes, ...mountsOf(state, seat, ctx)].filter((id) => state.cards[id]?.exhausted === false && !flagged(state, id, "cannotExhaust"));
}
