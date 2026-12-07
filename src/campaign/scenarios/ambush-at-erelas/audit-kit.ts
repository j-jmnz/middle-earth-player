// Rules: alep.loot-piles, rr.travel (data/rules/entries.json). The tables, the codes and the helpers the audit files of Ambush at Erelas share (audit-treacheries.test.ts, audit-enemies.test.ts, audit-locations.test.ts, audit-quest.test.ts).
import type { Effect } from "../../../catalog/boundary.ts";
import { type ScenarioState } from "../../../rules/core/state.ts";
import { lootPile } from "../../../rules/families/eorl/looter.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { drive, finish, idOf, legalIntents, opened, revealFromTop, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { pick } from "../../../../test/harness/pick.ts";

export const SID = "ambush-at-erelas";
export const COLD = "300027";
export const WINDS = "300028";
export const HUNGRY = "300029";
export const EXPOSED = "300030";
export const FARMHOUSE = "300031";
export const MILL = "300032";
export const CHAOS = "300056";
export const LOOTED = "300057";
export const SWORDSMAN = "300049";
export const ALLY = "ally";
// Player cards for the loot piles: Snowbourn Scout (leadership ally, 1), Son of Arnor (leadership ally, 3), Blade of Gondolin (tactics Item, 1), Dwarven Axe (tactics Item, 2), Ever Vigilant (leadership event, 1),
// Stand and Fight (spirit event, X), Common Cause (leadership event, 0), Wandering Took (spirit ally, 2), Rain of Arrows (tactics event, 1), The Favor of the Lady (spirit Condition, 2), Citadel Plate (tactics Item, 4).
export const SCOUT = "01016";
export const ARNOR = "01015";
export const BLADE = "01039";
export const AXE = "01041";
export const VIGILANT = "01020";
export const STAND = "01051";
export const CAUSE = "01021";
export const TOOK = "01043";
export const RAIN = "01033";
export const FAVOR = "01055";
export const PLATE = "01040";
export const BEORN = "01031";
export const PLAYER_CARDS = [BEORN, SCOUT, ARNOR, BLADE, AXE, VIGILANT, STAND, CAUSE, TOOK, RAIN, FAVOR, PLATE];

export type Made = ReturnType<typeof tableFromLayout>;
export const tableOf = (effects: readonly Effect[]) => (layout: Layout): Made => tableFromLayout(SID, layout, { effects, extra: PLAYER_CARDS });

export const inPlay = (state: ScenarioState, code: string, seat: number): number => Object.values(state.cards).filter((card) => card.code === code && card.zone === "play" && card.controller === seat).length;
export const exhausted = (state: ScenarioState, code: string): boolean => state.cards[idOf(state, code)]?.exhausted === true;
export const damageOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? -1;
export const pileOf = (state: ScenarioState, host: string): string[] => lootPile(state, idOf(state, host)).map((id) => state.cards[id]?.code ?? "").sort();
export const hostedBy = (state: ScenarioState, code: string, host: string): number => Object.values(state.cards).filter((card) => card.code === code && card.host === idOf(state, host)).length;
export const hostCode = (state: ScenarioState, code: string): string | undefined => {
  const host = state.cards[idOf(state, code)]?.host;
  return host ? state.cards[host]?.code : undefined;
};

/** The card is revealed from the top of the encounter deck by the first player and the choices it opens are answered. */
export function revealWith(made: Made, code: string, choose?: (state: ScenarioState) => string): ScenarioState {
  const steps: Parameters<typeof revealFromTop>[3] = [];
  return finish({ state: revealFromTop(made.state, made.ctx, code, steps).state, steps }, made.ctx, choose).state;
}
/** An answer that takes the option the keys name and writes down every option offered, so a test can read who was offered. */
export const recording = (seen: string[], ...keys: string[]) => (state: ScenarioState): string => {
  if (state.window?.kind === "choose") seen.push(...state.window.options);
  if (state.window?.kind === "choose") askedBy.push(state.window.seat);
  return pick(...keys)(state);
};
export const askedBy: number[] = [];
export const controllers = (state: ScenarioState, ids: readonly string[]): number[] => [...new Set(ids.map((id) => state.cards[id]?.controller ?? -1))];










export const RINGLEADER = "300047";
export const SLAVER = "300050";
export const BOWMAN = "300051";
export const THIEF = "300052";
export const GATES = "300053";
export const CROSSROADS = "300054";
export const STABLES = "300055";
export const BARRICADE = "300058";
export const GOODS = "300048";
export const DRIVE = "300086";
export const AMBUSH = "300087";
export const loot = (code: string, to: string, owner?: number) => ({ code, to, loot: true as const, ...(owner != null ? { owner } : {}) });
export const pileCodes = (state: ScenarioState, host: string): string[] => pileOf(state, host);

/** The refresh phase of the table runs to its end, and so does the end of the round. */
export function endOfRound(made: Made): ScenarioState {
  return finish(opened(made, settle(made.state, made.ctx, [])), made.ctx).state;
}
/** The players' characters attack the enemy together. */
export function attackWith(made: Made, enemy: string, attackers: readonly string[]): ScenarioState {
  const sent = send(opened(made), { type: "DeclareAttackers", enemyId: idOf(made.state, enemy), attackerIds: attackers.map((code) => idOf(made.state, code)) }, made.ctx);
  return drive(made, sent, (state) => state.stageCleared || state.pendingAttack == null).state;
}






export const hasIntent = (made: Made, type: string, state: ScenarioState = made.state): boolean => legalIntents(opened(made, state).state, made.ctx).some((intent) => intent.type === type);
/** The players travel to the location: the Travel intent the table offers, and the choices its cost opens answered. */
export function travelTo(made: Made, code: string, choose?: (state: ScenarioState) => string): ScenarioState {
  const run = opened(made);
  return finish(send(run, { type: "Travel", locationId: idOf(run.state, code) }, made.ctx), made.ctx, choose).state;
}
export const activeCode = (state: ScenarioState): string | undefined => (state.activeLocation ? state.cards[state.activeLocation]?.code : undefined);
export const threatsOf = (state: ScenarioState): number[] => state.seats.map((seat) => seat.threat);





export const resourcesOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.resources ?? -1;
export const stageCode = (state: ScenarioState): string | undefined => (state.questStage ? state.cards[state.questStage]?.code : undefined);
