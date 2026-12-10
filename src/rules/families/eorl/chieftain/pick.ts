// Rules: rr.traits, rr.unique-cards, rr.search (data/rules/entries.json); ledger lines 306184:A:1, 306188:A:2, 306191:A:1.
// The pick filters of the player cards of Blood in the Isen (src/catalog/effect-schema-pick.ts): `minTraits`, `topTraits`, `sharesTitleInPlay`, `differentTitle`, `exchangePair` and `guardsSource`. Each stops at its own field, so a pick that names none of them costs nothing.
import type { PickSpec } from "../../../../catalog/boundary.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlay } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { traitsOf } from "../../misc/traits.ts";

/** The title of a card as printed. */
const titleOf = (state: ScenarioState, id: string, ctx: ReduceContext): string => printedOf(ctx.cards, state.cards[id]?.code ?? "").name;

/** Whether a card in play (any player's, the staging area's too) has the title of this card. */
function titleInPlay(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  const title = titleOf(state, id, ctx);
  return Object.values(state.cards).some((other) => other.id !== id && inPlay(other.zone) && titleOf(state, other.id, ctx) === title);
}

// A unique card of the deck whose title differs from this hand card: the partner A Fair Exchange needs (306184:A:1).
function exchangePartner(state: ScenarioState, id: string, seat: number, ctx: ReduceContext): boolean {
  const mine = state.seats[seat];
  if (!mine) return false;
  const title = titleOf(state, id, ctx);
  return mine.deck.some((other) => printedOf(ctx.cards, state.cards[other]?.code ?? "").isUnique && titleOf(state, other, ctx) !== title);
}

/** The filters of this folder: false takes the card out of the pick. `at.picked` is the cards the running effect picked, `at.sourceId` the card whose record runs. */
export function chieftainPick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext, at: { seat: number; sourceId: string | null; picked?: readonly string[] }): boolean {
  if (spec.guardsSource === true && !(at.sourceId != null && state.cards[id]?.attachments.includes(at.sourceId))) return false;
  if (spec.minTraits != null && traitsOf(state, id, ctx).length < spec.minTraits) return false;
  if (spec.topTraits === true) {
    // The first X cards of the deck the card lies in, X the Traits the source's host has now (counted when the search starts, after the cost).
    const host = at.sourceId ? state.cards[at.sourceId]?.host : null;
    const place = state.seats[at.seat]?.deck.indexOf(id) ?? -1;
    if (host == null || place < 0 || place >= traitsOf(state, host, ctx).length) return false;
  }
  if (spec.exchangePair != null && !exchangePartner(state, id, at.seat, ctx)) return false;
  if (spec.sharesTitleInPlay === true && !titleInPlay(state, id, ctx)) return false;
  if (spec.differentTitle === true) {
    const last = at.picked?.at(-1);
    if (last != null && titleOf(state, last, ctx) === titleOf(state, id, ctx)) return false;
  }
  return true;
}
