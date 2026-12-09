// Rules: alep.vast, rr.restricted (data/rules/entries.json); ledger lines 300021:A:3 to 300026:A:1, 300071:A:1.
// The pick filters of The Horse Lord's Ire (src/catalog/effect-schema-pick.ts): `vast` ("the active location is vast", "vast locations in the staging area") and `restrictedRoom` (a hero that can hold one more Restricted attachment: the hero a Mount objective is claimed onto).
import type { PickSpec } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { restrictedLoad, travelBlocked, travelCostUnpayable } from "../../interpret/restrictions.ts";
import { restrictedLimit } from "../../player/attach.ts";
import { isVast } from "./vast.ts";
import { clueFilter } from "./clue-pick.ts";
import { printedOf } from "../../core/printed.ts";
import { traitsOf } from "../misc/traits.ts";
import { steedsPick } from "./steeds-reads.ts";
import { playOptions } from "../costs/play.ts";
import { atCavePick } from "./caves/pick.ts";
import { breePick } from "./bree/pick.ts";
import { nextToSource } from "./havens/discard.ts";
import { chieftainPick } from "./chieftain/pick.ts";
import { hostedByPick } from "./isen/pick.ts";

/** Whether the hero holds fewer Restricted attachments than its limit, so one more is no discard (rr.restricted). */
export const hasRestrictedRoom = (state: ScenarioState, id: string, ctx: ReduceContext): boolean => restrictedLoad(state, id, ctx) < restrictedLimit(state, id);

/** Whether the card shares a Trait with an enemy in the victory display (301006:A:2); a card in the display is not compared with itself. */
function sharesWithVictoryEnemy(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  const mine = traitsOf(state, id, ctx);
  if (mine.length === 0) return false;
  return state.victory.some((other) => other !== id && printedOf(ctx.cards, state.cards[other]?.code ?? "").type === "enemy" && traitsOf(state, other, ctx).some((trait) => mine.includes(trait)));
}

/** The family's filters: false takes the card out of the pick; a pick that names neither filter is left to the core. */
export function eorlPick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext, at?: { seat?: number; sourceId?: string | null; picked?: readonly string[] }): boolean {
  const { seat, sourceId, picked } = at ?? {};
  // `owned`: the chooser owns the card, whoever controls it (a card that changed control keeps its owner, rr.ownership-and-control; 302049:A:1, 302050:A:2).
  if (spec.owned === true) {
    const card = state.cards[id];
    if (!card || (card.owner ?? card.controller) !== seat) return false;
  }
  if (spec.atCave === true && !atCavePick(state, id, sourceId ?? null)) return false;
  if (spec.vast != null && isVast(state, id, ctx) !== spec.vast) return false;
  if (spec.playable === true) {
    const { playable: _playable, ...pick } = spec;
    if (seat == null || !playOptions(state, { verb: "PlayFromHand", pick }, seat, sourceId ?? null, ctx).includes(id)) return false;
  }
  if (seat != null && (spec.minTraits != null || spec.topTraits === true || spec.sharesTitleInPlay === true || spec.differentTitle === true || spec.exchangePair != null || spec.guardsSource === true) && !chieftainPick(state, id, spec, ctx, { seat, sourceId: sourceId ?? null, ...(picked ? { picked } : {}) })) return false;
  if (!clueFilter(state, id, spec, ctx) || !steedsPick(state, id, spec) || !breePick(state, id, spec, ctx) || !nextToSource(state, id, spec, sourceId) || !hostedByPick(state, id, spec, ctx)) return false;
  if (spec.defendedBySource === true && !(state.pendingAttack != null && state.pendingAttack.enemyId === sourceId && state.cards[id]?.controller === state.pendingAttack.seat)) return false;
  if (spec.travelable === true && (travelBlocked(state, ctx, id) || travelCostUnpayable(state, ctx, id))) return false;
  if (spec.sharesTraitWithVictory === true && !sharesWithVictoryEnemy(state, id, ctx)) return false;
  return spec.restrictedRoom !== true || hasRestrictedRoom(state, id, ctx);
}
