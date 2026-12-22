// The pick filter of Protector of the Pies (307061:A:2): `piesMostRestricted`, a hero with as many restricted attachments as any hero in play; with none anywhere every hero ties and the first player chooses (rr.first-player).
import type { PickSpec } from "../../../../catalog/boundary.ts";

import { printedOf } from "../../../core/printed.ts";
import { livingSeats, type ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";

export function piesPickMatches(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext): boolean {
  if (spec.fell !== "piesMostRestricted") return true;
  const count = (hero: string): number => (state.cards[hero]?.attachments ?? []).filter((attached) => printedOf(ctx.cards, state.cards[attached]?.code ?? "").keywords.restricted).length;
  const most = Math.max(...livingSeats(state).flatMap((seat) => state.seats[seat]?.heroes ?? []).map(count));
  return count(id) === most;
}
