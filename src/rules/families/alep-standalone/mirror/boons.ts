// Rules: alep.the-mirror-of-galadriel-mirror-log (data/rules/entries.json); ledger lines 505013:A:2, 505017:A:2, 505010:A:2.
// The boons a player has earned: the size of that player's Mirror log (`state.mirror.log`, one code for each copy; the briefing fills it).
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";

/** How many boons the seat has earned: the size of its Mirror log, 0 with no log. */
export function boonsEarned(state: ScenarioState, seat: number): number {
  return state.mirror?.log?.[seat]?.length ?? 0;
}

const WILL_OF_ILUVATAR = "505017";

/** "Villain enemies cannot be immune to this effect" (505017:A:2): the effect of The Will of Ilúvatar reaches a Villain whatever it is immune to. */
export function villainIgnoresImmunity(state: ScenarioState, id: string, sourceId: string | null, ctx: ReduceContext): boolean {
  const source = sourceId ? state.cards[sourceId] : undefined;
  const target = state.cards[id];
  return state.mirror != null && source?.code === WILL_OF_ILUVATAR && target != null && printedOf(ctx.cards, target.code).traits.includes("Villain");
}

/** The Response of Ring-bound Soldiers (505009:A:2) lets the Ring-lord player exhaust The One Ring: the Ring's immunity to non-Master player card effects does not stop the payment (agent recommendation, the card would never work otherwise). */
export function soldiersExhaustRing(state: ScenarioState, sourceId: string): boolean {
  return state.mirror != null && state.cards[sourceId]?.code === "505009";
}
