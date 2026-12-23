import { it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { answering, finish, idOf, legalIntents, legalTargets, opened, revealFromTop, send, tableFromLayout, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";
import type { PlayerIntent, ScenarioState } from "../../../rules/engine/reduce.ts";

// Test helper of the audit tests of The Brandywine Pursuit (audit*.test.ts beside it): the codes, the table and a driver that plays on from a moment, taking the answers and the Responses a test names.

export const [RAFT, DROGO, FORD, SHORES] = ["310085", "310086", "310087", "310088"];
export const [WATERFALLS, DETOUR, RAPIDS, GORGE, SWAMP, TUMULT, FALLS, WHITE] = ["310089", "310090", "310091", "310092", "310093", "310094", "310095", "310096"];
export const [AGILE, BRAWNY, TORCH, ADDER, RATS, BEAVER, SANDBANK] = ["310097", "310098", "310099", "310100", "310101", "310102", "310103"];
export const [SWANS, CURRENT, ROCKS, ROPES] = ["310104", "310105", "310106", "310107"];
export const [STAGE1, STAGE2, STAGE3] = ["310108", "310109", "310110"];
// Core player cards: Snowbourn Scout (ally, cost 1), Beorn (ally, cost 6), Dwarven Axe (Item), Citadel Plate (Item, +4 hit points), Sneak Attack, Northern Tracker, Legolas; Dawn Take You All (02118, discards a shadow card); Firefoot (a Mount).
export const [SCOUT, BEORN, AXE, PLATE, SNEAK, TRACKER, LEGOLAS, DAWN, FIREFOOT] = ["01016", "01031", "01041", "01040", "01023", "01045", "01005", "02118", "08004"];

export const make = (layout: Layout, effects: readonly Effect[] = EFFECTS): LayoutTable => tableFromLayout("the-brandywine-pursuit", layout, { effects, extra: [SCOUT, BEORN, AXE, PLATE, SNEAK, TRACKER, LEGOLAS, DAWN, FIREFOOT, "04110", "01017", "01029", "01057"] });

export const raft = (resources = 15, seat = 0) => ({ code: RAFT, resources, seat });
// A card by its code, either side of a two-sided one (Drogo's back has a code of its own).
export const card = (state: ScenarioState, code: string) => Object.values(state.cards).find((c) => c.code === code || c.code === `${code}~back`)!;
/** The Raft tokens of a seat. */
export const tokens = (state: ScenarioState, seat = 0): number => Object.values(state.cards).find((c) => c.code === RAFT && c.controller === seat)?.resources ?? -1;
/** The codes of the cards in a zone, sorted. */
export const inZone = (state: ScenarioState, zone: string): string[] => Object.values(state.cards).filter((c) => c.zone === zone).map((c) => c.code.slice(0, 6)).sort();
export const activeCode = (state: ScenarioState): string | undefined => (state.activeLocation ? state.cards[state.activeLocation]?.code : undefined);
export const damageOn = (state: ScenarioState, code: string): number => card(state, code).damage;
export const has = (state: ScenarioState, type: PlayerIntent["type"], code?: string, made?: LayoutTable): boolean =>
  legalIntents(state, made!.ctx).some((intent) => intent.type === type && (code == null || ("cardId" in intent && state.cards[intent.cardId as string]?.code === code)));
export const offered = (state: ScenarioState, made: LayoutTable, effectId: string): boolean => legalIntents(state, made.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === effectId);

export type Script = {
  /** The answers to the choices, in order: an option or the code of a card. */
  answers?: readonly string[];
  pick?: (state: ScenarioState) => string;
  /** The records triggered whenever they are offered (each once). */
  use?: readonly string[];
  /** The defenders of the attacks, in order, by code; null or none is undefended. */
  defend?: readonly (string | null)[];
  /** The card an undefended attack lands on (the defending player's first hero by default). */
  onto?: string;
};

export type Played = Run & { asked: (readonly string[])[]; used: string[] };

/** Plays on until `stop`: windows are passed, the choices answered, the records named triggered, attacks taken as `defend` says. */
export function on(made: LayoutTable, from: Run, stop: (state: ScenarioState) => boolean, script: Script = {}): Played {
  const answers = answering(...(script.answers ?? []));
  const pick = script.pick ?? answers.pick;
  const defend = [...(script.defend ?? [])];
  const use = [...(script.use ?? [])];
  const used: string[] = [];
  let current = from;
  for (let guard = 0; guard < 300 && !stop(current.state) && !current.state.lost; guard += 1) {
    const state = current.state;
    const window = state.window;
    if (window?.kind === "choose") {
      current = send(current, { type: "Choose", optionId: pick(state) || window.options[0]! }, made.ctx);
      continue;
    }
    if (window?.kind === "chooseEnemy") {
      current = send(current, { type: "ChooseEnemy", enemyId: window.options[0]! }, made.ctx);
      continue;
    }
    const intents = legalIntents(state, made.ctx);
    const wanted = intents.find((intent) => intent.type === "Trigger" && use.includes(intent.effectId));
    if (wanted && wanted.type === "Trigger") {
      use.splice(use.indexOf(wanted.effectId), 1);
      used.push(wanted.effectId);
      current = send(current, wanted as PlayerIntent, made.ctx);
      continue;
    }
    if (window?.kind === "archery") {
      // The archery total goes on the first target.
      const target = legalTargets(state, { type: "Distribute" }, made.ctx)[0]!;
      current = send(current, { type: "Distribute", assignments: [{ cardId: target, amount: window.total }] }, made.ctx);
      continue;
    }
    if (window?.kind === "defense") {
      const code = defend.shift();
      if (code) current = send(current, { type: "DeclareDefender", defenderId: idOf(state, code) }, made.ctx);
      else current = send(current, { type: "Undefended", heroId: script.onto ? idOf(state, script.onto) : state.seats[window.seat]!.heroes[0]! }, made.ctx);
      continue;
    }
    const pass = (["Pass", "DeclineTravel", "DeclineEngage", "DeclineAttack"] as const).map((type) => intents.find((intent) => intent.type === type)).find((intent) => intent != null);
    if (!pass) break;
    current = send(current, pass as PlayerIntent, made.ctx);
  }
  return { ...current, asked: answers.asked, used };
}

/** The characters commit and the quest phase is played to its end. */
export function quest(made: LayoutTable, commit: readonly string[], script: Script = {}): Played {
  const start = opened(made);
  const sent = send(start, commit.length ? { type: "Commit", cardIds: commit.map((code) => idOf(start.state, code)) } : { type: "Pass" }, made.ctx);
  return on(made, sent, (state) => state.phase !== "Quest", script);
}

/** The game goes on into the next round. */
export function nextRound(made: LayoutTable, from: Run, script: Script = {}): Played {
  const round = from.state.round;
  return on(made, from, (state) => state.round > round && state.window?.kind !== "choose", script);
}

/** The card is revealed from the top of the encounter deck and its choices answered. */
export function reveal(made: LayoutTable, code: string, script: Script = {}, seat?: number): Played {
  const steps: Run["steps"] = [];
  const answers = answering(...(script.answers ?? []));
  const run = finish({ state: revealFromTop(made.state, made.ctx, code, steps, seat).state, steps }, made.ctx, script.pick ?? answers.pick);
  return { ...run, asked: answers.asked, used: [] };
}

/** The first player attacks the enemy with these characters; the attack is played out. */
export function strike(made: LayoutTable, enemy: string, attackers: readonly string[], script: Script = {}, from: Run = opened(made)): Played {
  const target = from.state.seats.flatMap((seat) => seat.engaged).find((id) => from.state.cards[id]?.code === enemy)!;
  const sent = send(from, { type: "DeclareAttackers", enemyId: target, attackerIds: attackers.map((code) => idOf(from.state, code)) }, made.ctx);
  return on(made, sent, (state) => state.window?.kind === "playerAttack" || state.phase !== "Combat", script);
}

/** The engaged enemies attack and the combat phase goes on until the players declare their attacks (or the round is over). */
export function enemiesAttack(made: LayoutTable, script: Script = {}): Played {
  const sent = send(opened(made), { type: "DeclineEngage" }, made.ctx);
  return on(made, sent, (state) => state.window?.kind === "playerAttack" || state.round > made.state.round, script);
}

/** A further case of a line that a row in spec.test.ts or a `lineSpec` of these files proves without its records: `check` runs on every record only. */
export function lineShows(line: string, name: string, check: (effects: readonly Effect[]) => void): void {
  it(`${line} ${name}`, () => check(EFFECTS));
}
