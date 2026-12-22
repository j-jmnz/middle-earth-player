// Rules: rr.engaged, rr.in-play-and-out-of-play (data/rules/entries.json). The locations that are also enemies (307081:A:1) in the two pools the core's pick does not walk for them: an engaged one is a location in play, and an active one is an enemy in play.
import type { PickSpec } from "../../../../catalog/boundary.ts";
import { consideredEngagedSeats } from "../../../core/engaged.ts";
import { printedOf, type PrintedCard } from "../../../core/printed.ts";
import { livingSeats, type ScenarioState } from "../../../core/state.ts";

/** The cards a location or enemy pick gains beside `raw`: the enemy-locations engaged with a player for a location pick, the active ones for an enemy pick (with `engaged`, only where they are considered engaged with one of those players). */
export function enemyLocationPool(state: ScenarioState, spec: PickSpec, raw: readonly string[], cards: ReadonlyMap<string, PrintedCard>, asking: number): string[] {
  const marked = (id: string) => printedOf(cards, state.cards[id]?.code ?? "").alsoLocation === true && !raw.includes(id);
  if (spec.stagingOnly) return [];
  if (spec.type === "location") return spec.active || spec.controlled ? [] : state.seats.flatMap((seat) => seat.engaged).filter(marked);
  if (spec.type !== "enemy") return [];
  const active = [state.activeLocation, state.secondActiveLocation].filter((id): id is string => id != null && marked(id));
  if (spec.engaged == null) return active;
  const seats = spec.engaged === "you" ? [asking] : livingSeats(state).filter((seat) => spec.engaged !== "other" || seat !== asking);
  return active.filter((id) => consideredEngagedSeats(state, id, seats).length > 0);
}
