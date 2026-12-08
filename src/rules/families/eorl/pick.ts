// Rules: alep.vast, rr.restricted (data/rules/entries.json); ledger lines 300021:A:3 to 300026:A:1, 300071:A:1.
// The pick filters of The Horse Lord's Ire (src/catalog/effect-schema-pick.ts): `vast` ("the active location is vast", "vast locations in the staging area") and `restrictedRoom` (a hero that can hold one more Restricted attachment: the hero a Mount objective is claimed onto).
import type { PickSpec } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { restrictedLoad } from "../../interpret/restrictions.ts";
import { restrictedLimit } from "../../player/attach.ts";
import { isVast } from "./vast.ts";
import { clueFilter } from "./clue-pick.ts";

/** Whether the hero holds fewer Restricted attachments than its limit, so one more is no discard (rr.restricted). */
export const hasRestrictedRoom = (state: ScenarioState, id: string, ctx: ReduceContext): boolean => restrictedLoad(state, id, ctx) < restrictedLimit(state, id);

/** The family's filters: false takes the card out of the pick; a pick that names neither filter is left to the core. */
export function eorlPick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext): boolean {
  if (spec.vast != null && isVast(state, id, ctx) !== spec.vast) return false;
  if (!clueFilter(state, id, spec, ctx)) return false;
  return spec.restrictedRoom !== true || hasRestrictedRoom(state, id, ctx);
}
