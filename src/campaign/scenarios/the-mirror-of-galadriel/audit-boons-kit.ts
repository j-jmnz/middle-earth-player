// Rules: alep.the-mirror-of-galadriel-mirror-log, alep.the-mirror-of-galadriel-retreat (data/rules/entries.json). The table and the helpers the audit files of the Mirror of Galadriel's boons, ring, Gandalf and titles share (audit-boons*.test.ts).
import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { drive, finish, idOf, legalIntents, legalTargets, opened, revealFromTop, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

export const SID = "the-mirror-of-galadriel";
export const RING = "505044";
export const TOWER = "505052";
export const STAGE_1 = "505006";
export const BOONS = ["505009", "505010", "505011", "505012", "505013", "505014", "505015", "505016", "505017", "505018", "506063", "506064", "506065", "506066", "506067"];
export const EXTRA = [...BOONS, RING, "505043", "505057", "505058", "505059", "505060", "505061", "506072", "506087", "506088", "506089", "505047", "01016", "01015", "01031", "01039", "01041", "01020", "02119", "19031", "143023", "02095", "01012", "01007", "145002", "300033", "01028", "12144", "01050", "01043", "01013"];
export type Made = ReturnType<typeof tableFromLayout>;
export const tableOf = (effects: readonly Effect[], round?: number) => (layout: Layout): Made => tableFromLayout(SID, layout, { effects, extra: EXTRA, ...(round != null ? { round } : {}) });

export const progressOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? -1;
export const exhaustedCard = (state: ScenarioState, code: string): boolean => state.cards[idOf(state, code)]?.exhausted === true;
export const zoneOfCode = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;
export const countIn = (state: ScenarioState, code: string, zone: string): number => Object.values(state.cards).filter((card) => card.code === code && card.zone === zone).length;

/** An Action of a card is used (the first of the card's code, or `cardId`), and the choices it opens are answered by `pick` (the first option by default). */
export function triggerAction(made: Made, state: ScenarioState, code: string, effectId: string, pick?: (state: ScenarioState) => string, fromCard?: number): ScenarioState {
  // `fromCard`: tokens paid from the pool of the card itself.
  const cardId = idOf(state, code);
  const run = send(opened(made, state), { type: "Trigger", cardId, effectId, ...(fromCard ? { payments: [{ heroId: cardId, amount: fromCard }] } : {}) } as never, made.ctx);
  return finish(run, made.ctx, pick).state;
}
export const offers = (made: Made, state: ScenarioState, effectId: string): boolean => legalIntents(opened(made, state).state, made.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === effectId);
export { drive, finish, revealFromTop };

// The hero asked for takes the attack; when it is gone (destroyed by an earlier attack), the first hero the engine offers does.
function undefendedHero(state: ScenarioState, made: Made, wanted: string): string {
  const offered = legalTargets(state, { type: "Undefended" }, made.ctx);
  return offered.includes(wanted) ? wanted : (offered[0] ?? wanted);
}
export type Run = { state: ScenarioState; steps: Parameters<typeof send>[0]["steps"] };
export type PlayOptions = { use?: readonly string[]; stop?: (state: ScenarioState) => boolean; pick?: (state: ScenarioState) => string; undefended?: string; defender?: string; engage?: string; engageSeat?: number; attacker?: string; payments?: readonly { heroId: string; amount: number }[] };

/**
 * Every window goes by with a Pass; a Response or Action of `use` is triggered once when offered; a choice takes the option `pick` names; a defense window is answered by `undefended` (that hero takes the attack) or `defender`;
 * an engagement window by engaging `engage` (a card id) or declining. Stops when `stop` holds or no intent is left to send.
 */
export function runUntil(made: Made, from: Run, options: PlayOptions = {}): Run & { used: string[] } {
  let run = from;
  const used: string[] = [];
  for (let guard = 0; guard < 80 && !(options.stop?.(run.state) ?? false); guard += 1) {
    if (run.state.window?.kind === "choose" || run.state.window?.kind === "look") {
      run = finish(run, made.ctx, options.pick);
      continue;
    }
    if (run.state.window?.kind === "chooseEnemy") {
      run = send(run, { type: "ChooseEnemy", enemyId: options.attacker && run.state.window.options.includes(options.attacker) ? options.attacker : (run.state.window.options[0] ?? "") }, made.ctx);
      continue;
    }
    const intents = legalIntents(run.state, made.ctx);
    const trigger = intents.find((intent) => intent.type === "Trigger" && (options.use ?? []).includes(intent.effectId) && !used.includes(intent.effectId));
    if (trigger) {
      used.push((trigger as { effectId: string }).effectId);
      run = send(run, (options.payments ? { ...trigger, payments: options.payments } : trigger) as never, made.ctx);
      continue;
    }
    const next = (options.defender && intents.find((intent) => intent.type === "DeclareDefender") ? ({ type: "DeclareDefender", defenderId: options.defender } as const) : undefined)
      ?? (options.undefended && intents.find((intent) => intent.type === "Undefended") ? ({ type: "Undefended", heroId: undefendedHero(run.state, made, options.undefended) } as const) : undefined)
      ?? (options.engage && (options.engageSeat ?? run.state.activeSeat) === run.state.activeSeat && intents.find((intent) => intent.type === "Engage") ? ({ type: "Engage", enemyId: options.engage } as const) : undefined)
      ?? intents.find((intent) => intent.type === "Pass" || intent.type === "DeclineEngage" || intent.type === "DeclineAttack");
    if (!next) break;
    run = send(run, next, made.ctx);
  }
  return { ...run, used };
}

// The choices a fight opens: `picks` records the options of each, and `taking` is the one it takes.
export function picker(taking: string) {
  const offered: (readonly string[])[] = [];
  return { offered, pick: (state: ScenarioState): string => {
    const window = state.window;
    const options = window?.kind === "choose" ? window.options : [];
    offered.push(options);
    return options.includes(taking) ? taking : (options[0] ?? "");
  } };
}
