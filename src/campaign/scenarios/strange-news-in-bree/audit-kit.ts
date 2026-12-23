// Test helper of the card audit of Strange News in Bree: the table, the moments and the readers the audit files share (docs/agents/card-audit.md).
import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { legalIntents, type PlayerIntent } from "../../../rules/engine/reduce.ts";
import { answering, drive, fightEnemy, finish, idOf, opened, revealFromTop, send, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";
import { bree, TOWN, type Made } from "./kit.ts";

export { answering, TOWN };
export type { Made };

export const [CROWD, PONY, SUSIE, ORCEYES, TRIBUTE] = ["308022", "308021", "308018", "308019", "308020"];
export const [WEB, MARKET_Q, LOST, RUMORS_Q, EVERYWHERE, THIEVES] = ["308012", "308013", "308014", "308015", "308016", "308017"];
export const [VIGILANTE, COLLECTOR, ALLEY, MARKET, GUARDHOUSE, SQUARE, TAVERN, RIOT, RUMORS, PLAN] = ["308024", "308025", "308026", "308027", "308028", "308029", "308030", "308031", "308032", "308033"];
export const [DRAWING, ROAD, RETREAT, EAVES, HARBINGER, STALKER, THIEF, PRIESTESS] = ["307024", "307025", "307026", "307027", "307040", "307041", "307042", "307043"];
// Core cards: Guard of the Citadel (cost 2), Faramir (cost 4), Son of Arnor (cost 3), Snowbourn Scout (cost 1, 1 hit point), Gandalf (cost 5), Steward of Gondor (cost 2), Citadel Plate (cost 4).
export const [GUARD, FARAMIR, ARNOR, SCOUT, GANDALF, STEWARD, PLATE] = ["01013", "01014", "01015", "01016", "01073", "01026", "01040"];
export const [AXEHAND, SPEARMAN, LEGOLAS, SNARE, ARAGORN, BERAVOR] = ["01028", "01029", "01005", "01069", "01001", "01012"];
const EXTRA = [GUARD, FARAMIR, ARNOR, SCOUT, GANDALF, STEWARD, PLATE, AXEHAND, SPEARMAN, LEGOLAS, SNARE, ARAGORN, BERAVOR];

export const make = (effects: readonly Effect[], layout: Layout = {}): Made => bree(effects, layout, EXTRA);

export const town = (progress: number) => ({ code: TOWN, progress });
export const wolves = (progress: number) => ({ code: TOWN, progress, upgraded: true as const });
export const townOf = (state: ScenarioState) => state.cards[idOf(state, TOWN)]!;
export const crowdOf = (state: ScenarioState) => Object.values(state.cards).find((card) => card.code.startsWith(CROWD))!;
export const threats = (state: ScenarioState): number[] => state.seats.map((seat) => seat.threat);
export const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]!.damage;
export const mine = (code: string, seat = 0, resources = 0) => ({ code, seat, resources });

export const choose = (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "");

/** The last passes of a round: the combat and refresh phases end and the round number goes up, every end-of-round effect resolved. */
export function endRound(made: Made, pick?: (state: ScenarioState) => string): ScenarioState {
  const round = made.state.round;
  return playing(made, opened(made), (state) => state.round > round && state.window?.kind !== "choose", [], pick).state;
}

/** The card revealed from the top of the encounter deck with every look and choice answered; attacks it opens are fought out, undefended on the attacked player's first hero. */
export function revealed(made: Made, code: string, pick?: (state: ScenarioState) => string, state: ScenarioState = made.state): ScenarioState {
  let run = finish({ state: revealFromTop(state, made.ctx, code, []).state, steps: [] }, made.ctx, pick);
  for (let guard = 0; guard < 30 && run.state.window != null; guard += 1) {
    if (run.state.window.kind === "defense") run = send(run, { type: "Undefended", heroId: run.state.seats[run.state.window.seat]!.heroes[0]! }, made.ctx);
    else if (run.state.window.kind === "choose" || run.state.window.kind === "look") run = finish(run, made.ctx, pick);
    else {
      const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass");
      if (!pass) break;
      run = send(run, pass as PlayerIntent, made.ctx);
    }
  }
  return run.state;
}

/** A real attack of `enemy` with `shadow` dealt to it, against the first player. */
export const attack = (effects: readonly Effect[], shadow: string, enemy: string, layout: Layout, options: Parameters<typeof fightEnemy>[4] = {}) => fightEnemy((asked: Layout) => make(effects, asked), shadow, enemy, layout, options);

/** The players' attack on the engaged enemy, to its end. */
export function strike(made: Made, enemy: string, attackers: readonly string[], pick?: (state: ScenarioState) => string): Run {
  const start = opened(made);
  const sent = send(start, { type: "DeclareAttackers", enemyId: idOf(start.state, enemy), attackerIds: attackers.map((code) => idOf(start.state, code)) }, made.ctx);
  return drive(made, sent, (state) => state.window?.kind === "playerAttack" || state.phase !== "Combat", pick);
}

/** The characters commit to the quest and the quest phase runs to its end. */
export function quest(made: Made, commit: readonly string[], pick?: (state: ScenarioState) => string, state: ScenarioState = made.state): Run {
  const start = opened(made, state);
  const sent = send(start, commit.length ? { type: "Commit", cardIds: commit.map((code) => idOf(start.state, code)) } : { type: "Pass" }, made.ctx);
  return drive(made, sent, (now) => now.phase !== "Quest" && now.window?.kind !== "choose", pick);
}

/** The game goes on, the listed Responses triggered when offered and every other window passed; `offered` collects each Response offered. */
export function playing(made: Made, from: Run, stop: (state: ScenarioState) => boolean, triggers: readonly string[] = [], pick?: (state: ScenarioState) => string): Run & { offered: string[] } {
  let run = from;
  const offered: string[] = [];
  for (let guard = 0; guard < 80 && !stop(run.state) && !run.state.lost && !run.state.stageCleared; guard += 1) {
    const window = run.state.window;
    const intents = legalIntents(run.state, made.ctx);
    for (const intent of intents) if (intent.type === "Trigger") offered.push(intent.effectId);
    const used = intents.find((intent) => intent.type === "Trigger" && triggers.includes(intent.effectId));
    if (used) run = send(run, used as PlayerIntent, made.ctx);
    else if (window?.kind === "choose" || window?.kind === "look") run = finish(run, made.ctx, pick);
    else if (window?.kind === "defense") run = send(run, { type: "Undefended", heroId: run.state.seats[window.seat]!.heroes[0]! }, made.ctx);
    else if (window?.kind === "chooseEnemy") run = send(run, { type: "ChooseEnemy", enemyId: window.options[0]! }, made.ctx);
    else {
      const pass = ["Pass", "DeclineTravel", "DeclineEngage", "DeclineAttack"].map((type) => intents.find((intent) => intent.type === type)).find((intent) => intent != null);
      if (!pass) break;
      run = send(run, pass as PlayerIntent, made.ctx);
    }
  }
  return { ...run, offered };
}

/** The players travel to the location from the travel window, and its Responses are answered; the run stops when the travel phase ends. */
export function travel(made: Made, code: string, triggers: readonly string[] = [], pick?: (state: ScenarioState) => string) {
  const start = opened(made);
  const sent = send(start, { type: "Travel", locationId: idOf(start.state, code) }, made.ctx);
  return playing(made, sent, (state) => state.phase !== "Travel" && state.window?.kind !== "choose", triggers, pick);
}
