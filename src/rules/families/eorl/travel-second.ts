// Rules: rr.travel, rr.active-location, faq.two-active-locations (data/rules/entries.json); ledger line 301002:A:2.
//
// Widfast's "Travel Action: If there is 1 active location, spend 1 resource ... to travel to another location, resolving its Travel effect. (There are now 2 active locations.)" The location the
// record picked is marked for the rest of the phase, and the Travel intent's own path runs (travelIntent: its Travel cost and Travel effect resolve first, in a frame): where the players travel to it,
// the family's travel hook lets it take the second active slot, as Fisherman's Dock does (families/smaug/index.ts).
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";
import { travelIntent } from "../../quest/travel.ts";
import type { Focus } from "../index.ts";
import { lastPickedCard } from "../play/refs.ts";
import { activeLocations } from "../south/locations.ts";

/** TravelAsSecond: the picked location in the staging area travels as a second active location while exactly 1 location is active. */
export function travelAsSecond(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = lastPickedCard(state);
  if (!id || state.cards[id]?.zone !== "staging" || activeLocations(state).length !== 1) return state;
  const marked = { ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId: focus.sourceId ?? id, stat: "travelsSecond" as const, amount: 1, until: "endOfPhase" as const }] };
  return travelIntent(marked, id, ctx, steps);
}

/** The travel hook: a location marked by TravelAsSecond may become the second active location. */
export const takesSecondSlot = (state: ScenarioState, locationId: string): boolean => flagged(state, locationId, "travelsSecond");
