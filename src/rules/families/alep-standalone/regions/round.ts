// Rules: alep.exploring-middle-earth (data/rules/entries.json). What the map remembers for one round, as flags that end with it: an enemy that was on the current region at any point of the round (`regionMet`: it may be optionally engaged and makes engagement checks), and the free move of the
// round used (`regionMoved` on the table).
import type { ScenarioState } from "../../../core/state.ts";
import { flagged } from "../../../core/state.ts";

/** The enemy was on the current region at some point of this round: it lies on it now, or it was noted when it was placed or the group moved to it. */
export const isMet = (state: ScenarioState, id: string): boolean => (state.regions?.current != null && state.regions.at[id] === state.regions.current) || (state.modifiers.length > 0 && flagged(state, id, "regionMet"));

/** The enemy is noted as met until the end of the round. */
export const noteMet = (state: ScenarioState, id: string): ScenarioState => (flagged(state, id, "regionMet") ? state : { ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId: id, stat: "regionMet", amount: 1, until: "endOfRound" }] });

/** The free move of the round is used. */
export const freeMoveUsed = (state: ScenarioState): boolean => state.modifiers.length > 0 && flagged(state, "table", "regionMoved");

/** The free move of the round is noted as used. */
export const noteFreeMove = (state: ScenarioState): ScenarioState => (freeMoveUsed(state) ? state : { ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "regionMoved", amount: 1, until: "endOfRound" }] });
