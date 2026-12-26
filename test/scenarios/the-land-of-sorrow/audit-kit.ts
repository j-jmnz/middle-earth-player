// Helpers of the Land of Sorrow audit tests (audit-*.test.ts): the card codes, the tables, the deal, the camp, quest, attack and reveal drivers.
import { expect } from "vitest";
import type { Effect } from "../../../src/catalog/boundary.ts";
import { updateCard, type CardInstance, type Modifier, type ScenarioState } from "../../../src/rules/core/state.ts";
import { moveCard } from "../../../src/rules/core/zones.ts";
import { startScenario } from "../../../src/rules/engine/reduce.ts";
import type { PlayerIntent, ReduceContext } from "../../../src/rules/engine/reduce.ts";
import { fillerRecord, finish, idOf, fightEnemy, legalIntents, legalTargets, opening, opened, revealFromTop, PASSING, send, start, tableFromLayout, type Layout, type Run } from "../../harness/scene-kit.ts";
import { buildStart } from "../../../src/campaign/start.ts";
import { loadAnyScenario, loadCampaigns } from "../../../scripts/data/load-scenarios.ts";
import { pick } from "../../harness/pick.ts";

export const SID = "the-land-of-sorrow";
export const ULWARTH = "22118";
export const LORGAN = "22119";
export const BORLACH = "22120";
export const BARRACKS = "22121";
export const QUARTERS = "22122";
export const STOREHOUSE = "22123";
export const EDRAHIL = "22124";
export const ARADOR = "22125";
export const FARIN = "22126";
export const GUARD = "22127";
export const SLAVER = "22128";
export const FIELDS = "22129";
export const TOWER = "22130";
export const WHIP = "22131";
export const CRUELTY = "22132";
export const BROKEN = "22133";
export const STAGE1 = "22135";
export const STAGE2 = "22136";
export const RAIDER = "21020";
export const WARRIOR = "21021";
export const PLAINS = "21025";
// A Ranged hero and a Sentinel hero (heroes, so the allies line of Ulwarth does not decide the moment).
export const LEGOLAS = "01005";
export const ARAGORN = "01001";
export const WARDENS = [ULWARTH, LORGAN, BORLACH];
export const CAMPS = [BARRACKS, QUARTERS, STOREHOUSE];
export const CAPTIVES = [EDRAHIL, ARADOR, FARIN];

export type Made = ReturnType<typeof tableFromLayout>;
export const tableOf = (effects: readonly Effect[]) => (layout: Layout): Made => tableFromLayout(SID, layout, { effects, extra: [LEGOLAS, ARAGORN] });

/** The real deal of the scenario (Setup run, the first round not begun) for the seats, on the records given. */
export function dealt(effects: readonly Effect[], seatCount: 1 | 2, seed: number): { state: ScenarioState; ctx: ReduceContext } {
  const campaign = loadCampaigns().find((one) => one.scenarios.includes(SID));
  if (campaign === undefined) throw new Error("no campaign plays the scenario");
  const base = tableOf(effects)({});
  const ctx: ReduceContext = { effects: [...effects, fillerRecord("filler")], cards: base.ctx.cards };
  const seats = [{ heroes: ["dh1", "dh2"], deck: [] }, { heroes: ["dh3"], deck: [] }].slice(0, seatCount);
  const deal = buildStart({ campaign, scenario: loadAnyScenario(SID), seatCount, seed, threatModifier: 0, seats, effects, mode: "standalone" });
  let run: Run = start(startScenario(deal, { effects, cards: ctx.cards }));
  for (let guard = 0; guard < 6 && run.state.window?.kind === "mulligan"; guard += 1) run = send(run, { type: "Keep" }, ctx);
  return { state: finish(run, ctx).state, ctx };
}
export const idsIn = (state: ScenarioState, zone: string, codes: readonly string[]): string[] => Object.values(state.cards).filter((card) => card.zone === zone && codes.includes(card.code)).map((card) => card.id);
export const hostCode = (state: ScenarioState, id: string): string | undefined => {
  const host = state.cards[id]?.host;
  return host ? state.cards[host]?.code : undefined;
};

export const wardenUnder = (state: ScenarioState, camp: string): string => Object.values(state.cards).find((card) => card.zone === "under" && WARDENS.includes(card.code) && card.host === idOf(state, camp))?.id ?? "";
export const zoneOfId = (state: ScenarioState, id: string): string | undefined => state.cards[id]?.zone;
export const firstTo = (state: ScenarioState, firstPlayer: 0 | 1): ScenarioState => ({ ...state, firstPlayer });

/** The players travel to the Camp in a real Travel phase of the real deal; the choices that follow take the first options. */
export function travelledToCamp(effects: readonly Effect[], seatCount: 1 | 2, seed: number, camp: string, firstPlayer: 0 | 1 = 0): { before: ScenarioState; run: Run; ctx: ReduceContext; warden: string } {
  const deal = dealt(effects, seatCount, seed);
  const before = firstTo({ ...deal.state, ...opening("Travel") }, firstPlayer);
  const warden = wardenUnder(before, camp);
  const sent = send(opened({ state: before, ctx: deal.ctx }), { type: "Travel", locationId: idOf(before, camp) }, deal.ctx);
  return { before, run: finish(sent, deal.ctx), ctx: deal.ctx, warden };
}
export const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";

export const HEROES = ["dh1", "dh2", "dh3"];
/** The quest phase is played to its end: every seat commits all its heroes, every window is passed, a choice takes the first option. */
export function questPhase(ctx: ReduceContext, from: ScenarioState, options: { commit?: boolean; also?: readonly string[]; trigger?: string; keys?: readonly string[]; seats?: readonly number[] } = {}): Run {
  const commit = options.commit !== false;
  const ours = [...HEROES, ...(options.also ?? [])];
  // Each hero has +6 Willpower (a stand-in boost from outside the scenario), so the staging area's threat never decides the moment under test.
  const strong = Object.values(from.cards).filter((card) => HEROES.includes(card.code)).map((card): Modifier => ({ instanceId: card.id, sourceId: card.id, stat: "willpower", amount: 6, until: "endOfPhase" }));
  let run: Run = opened({ state: { ...from, ...opening("Quest"), activeSeat: from.firstPlayer, modifiers: [...from.modifiers, ...strong] }, ctx });
  for (let guard = 0; guard < 80 && (run.state.phase === "Quest" || run.state.window?.kind === "choose") && !run.state.lost && !run.state.stageCleared; guard += 1) {
    const state = run.state;
    if (state.window?.kind === "choose") {
      run = send(run, { type: "Choose", optionId: pick(...(options.keys ?? []))(state) }, ctx);
      continue;
    }
    const intents = legalIntents(state, ctx);
    const ids = intents.some((intent) => intent.type === "Commit") && commit ? legalTargets(state, { type: "Commit" }, ctx).filter((id) => state.cards[id]?.committed !== true && ours.includes(state.cards[id]?.code ?? "") && (options.seats ?? [0, 1]).includes(state.cards[id]?.controller ?? 0)) : [];
    if (ids.length > 0) {
      run = send(run, { type: "Commit", cardIds: ids }, ctx);
      continue;
    }
    const response = options.trigger === undefined ? undefined : intents.find((intent) => intent.type === "Trigger" && state.cards[intent.cardId]?.code === options.trigger);
    if (response) return send(run, response as PlayerIntent, ctx);
    const pass = PASSING.map((type) => intents.find((intent) => intent.type === type)).find((intent) => intent != null);
    if (!pass) break;
    run = send(run, pass as PlayerIntent, ctx);
  }
  return run;
}
export const cardOf = (state: ScenarioState, code: string): CardInstance => {
  const card = state.cards[idOf(state, code)];
  if (card === undefined) throw new Error(`no card ${code}`);
  return card;
};

/** The players travel to the Camp, then quest in the next quest phase with the Camp one point short of explored; the quest phase is played to its end. */
export function exploredCamp(effects: readonly Effect[], seatCount: 1 | 2, seed: number, camp: string, firstPlayer: 0 | 1 = 0): { state: ScenarioState; ctx: ReduceContext; captive: string; before: ScenarioState } {
  const travelled = travelledToCamp(effects, seatCount, seed, camp, firstPlayer);
  const active = travelled.run.state.activeLocation ?? "";
  const captive = hostCode(travelled.run.state, active) ?? "";
  // The Warden that came into play is out of the way of the quest: the table's deck is empty so no card is revealed.
  const points = travelled.ctx.cards.get(camp)?.questPoints ?? 1;
  const ready = { ...updateCard(travelled.run.state, active, { progress: points - 1 }), encounterDeck: [], encounterDiscard: [] };
  const done = questPhase(travelled.ctx, ready);
  return { state: done.state, ctx: travelled.ctx, captive, before: ready };
}

export const stageCode = (state: ScenarioState): string | undefined => (state.questStage ? state.cards[state.questStage]?.code : undefined);

/** The real deal, with the first player holding the Captives of the Camps that are not `third` (their Camps explored, in the victory display) and the progress of stage 1B full. */
export function twoCaptivesFreed(effects: readonly Effect[], seatCount: 1 | 2, seed: number, third: string, held = 2): { state: ScenarioState; ctx: ReduceContext } {
  const deal = dealt(effects, seatCount, seed);
  let state = deal.state;
  const freed = CAMPS.filter((camp) => camp !== third).slice(0, held);
  for (const camp of freed) {
    const captive = idOf(state, hostCode(state, idOf(state, camp)) ?? "");
    state = moveCard(moveCard(state, idOf(state, camp), { zone: "victory" }), captive, { zone: "play", seat: 0 });
  }
  const stage = state.questStage ?? "";
  return { state: updateCard(state, stage, { progress: state.cards[stage] ? (deal.ctx.cards.get(STAGE1)?.questPoints ?? 15) : 0 }), ctx: deal.ctx };
}

/** The table of an enemy engaged with the first seat, the Encounter phase passed to the defense window of its attack (`filler` hand, a filler enemy as the shadow card). */
export function atDefense(effects: readonly Effect[], enemy: string, layout: Layout): { made: Made; run: Run } {
  const made = tableOf(effects)({ phase: "Encounter", engaged: [{ code: enemy, seat: 0 }], deck: ["f0", "f0", "f0", "f0"], ...layout });
  let run: Run = send(opened(made), { type: "DeclineEngage" }, made.ctx);
  for (let guard = 0; guard < 40 && run.state.window?.kind !== "defense"; guard += 1) {
    if (run.state.window?.kind === "chooseEnemy") {
      run = send(run, { type: "ChooseEnemy", enemyId: run.state.window.options[0] ?? "" }, made.ctx);
      continue;
    }
    const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineAttack" || intent.type === "DeclineEngage");
    if (!pass) break;
    run = send(run, pass as PlayerIntent, made.ctx);
  }
  expect(run.state.window?.kind).toBe("defense");
  return { made, run };
}

export const hurtHero = (amount: number) => (state: ScenarioState, made: { hero: string }): ScenarioState => updateCard(state, made.hero, { damage: amount });
export const fought = (effects: readonly Effect[], enemy: string, layout: Layout, options: Parameters<typeof fightEnemy<Made, Layout>>[4] = {}) => fightEnemy(tableOf(effects), "f0", enemy, layout, options);

export const inHand = (state: ScenarioState, seat: number): number => state.seats[seat]?.hand.length ?? 0;
export const DECKS: Layout["deckOf"] = [{ code: "filler", seat: 0 }, { code: "filler", seat: 0 }, { code: "filler", seat: 1 }, { code: "filler", seat: 1 }];

/** The first Trigger intent the engine offers for the card of the code, or undefined. */
export const triggerFor = (state: ScenarioState, ctx: ReduceContext, code: string): PlayerIntent | undefined => legalIntents(state, ctx).find((intent): intent is Extract<typeof intent, { type: "Trigger" }> => intent.type === "Trigger" && state.cards[intent.cardId]?.code === code) as PlayerIntent | undefined;
/** The attack in progress is passed until the next defense window (or the end of the attack). */
export function passAttack(run: Run, ctx: ReduceContext): Run {
  let current = run;
  for (let guard = 0; guard < 30 && current.state.window?.kind !== "defense" && (current.state.pendingAttack != null || current.state.window?.kind === "choose" || current.state.window?.kind === "chooseEnemy"); guard += 1) {
    if (current.state.window?.kind === "chooseEnemy") {
      current = send(current, { type: "ChooseEnemy", enemyId: current.state.window.options[0] ?? "" }, ctx);
      continue;
    }
    if (current.state.window?.kind === "choose") {
      current = send(current, { type: "Choose", optionId: pick()(current.state) }, ctx);
      continue;
    }
    const pass = legalIntents(current.state, ctx).find((intent) => intent.type === "Pass");
    if (!pass) break;
    current = send(current, pass, ctx);
  }
  return current;
}

/** The card is revealed from the top of the encounter deck by the first player; the steps and the state before the choices are answered. */
export function revealedCard(made: Made, code: string): Run {
  const steps: Parameters<typeof revealFromTop>[3] = [];
  const top = revealFromTop(made.state, made.ctx, code, steps);
  return { state: top.state, steps };
}

/** The choices of a revealed card: the damage option or the threat option as the seat's answer says, any other choice its first option. */
export const answers = (...bySeat: readonly string[]) => (state: ScenarioState): string => {
  const window = state.window?.kind === "choose" ? state.window : undefined;
  const wanted = window ? bySeat[window.seat] : undefined;
  return window?.options.find((option) => option === wanted) ?? window?.options[0] ?? "";
};

