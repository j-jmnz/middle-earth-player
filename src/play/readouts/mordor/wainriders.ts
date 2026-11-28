// Rules: vom.the-circuit, vom.race-keyword, vom.racing-x-tests, rr.engaged (data/rules/entries.json); ledger lines 22064:A:1, 22064:A:2, 22065:A:1, 22065:A:2, 22066:A:3, 22072:A:1, 22075:B:1, 22075:B:2 (docs/scenarios/vengeance-of-mordor/challenge-of-the-wainriders.md, Table).
//
// The numbers Challenge of the Wainriders keeps in view: the circuit (where The Challengers and The Wainriders stand on the six stages and which is ahead), the damage on The Wainriders' stage against its quest points, the results the racing test needs now,
// and a mark on each seat while Wainrider Champion is considered engaged with it. The engine decided each (`circuitView`, `required`, `consideredEngagedSeats`); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { consideredEngagedSeats } from "../../../rules/core/engaged.ts";
import { flagged, heldAmount, livingSeats } from "../../../rules/core/state.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { circuitView } from "../../../rules/families/mordor/circuit.ts";
import { required } from "../../../rules/families/mordor/race.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";
import { effectsOf } from "../../../rules/windows/listen.ts";
import type { TableDial } from "../dials.ts";
import type { HandMark } from "../isengard.ts";
import { championCardWords, championMarkLabel, championMarkWords, leadLimitWords, leadWord, leadWords, needWords, wainridersDamageWords, wainridersLimitWords } from "./wainriders-words.ts";

const SCENARIO = "challenge-of-the-wainriders";
const CHAMPION = "22066";

const seatWho = (game: ScenarioState, seat: number): string => (game.seatCount > 1 ? `Player ${seat + 1}` : "you");
const championOf = (game: ScenarioState) => Object.values(game.cards).find((card) => card.code === CHAMPION && card.zone === "staging");

/** The stat and result of the racing test of a race stage, read from its record. */
function testOf(ctx: ReduceContext, code: string): { stat: string; result: string } | null {
  for (const effect of effectsOf(ctx, code)) {
    for (const instruction of effect.instructions) if (instruction.verb === "RacingTest") return { stat: instruction.stat, result: instruction.result.toUpperCase() };
  }
  return null;
}

/** The dials the table holds now, in the order of what matters: Lead (the circuit: who is ahead, with the stage each stands on), Damage (on The Wainriders' stage, against its quest points) and Need (the results the racing test of the current stage needs). None in any other scenario. */
export function wainridersDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO) return [];
  const view = circuitView(game, ctx);
  if (!view) return [];
  const total = view.lap * view.laps;
  const lead = view.challengers - view.wainriders;
  const dials: TableDial[] = [
    { id: "lead", testID: "wainriders-lead", label: "Lead", name: "The Challengers' lead over The Wainriders, in stages:", value: lead, limit: total, filled: view.challengers, goal: true, word: leadWord(lead), limitWords: leadLimitWords(total), note: leadWords(view.challengers, view.wainriders, view.lap, view.laps) },
  ];
  const stage = view.wainridersStage;
  if (stage) {
    const last = view.wainriders === total - 1;
    dials.push({
      id: "damage",
      testID: "wainriders-damage",
      label: "Damage",
      name: `Damage on ${nameOf(stage.code)}, The Wainriders' stage:`,
      value: stage.damage,
      limit: view.points,
      warms: true,
      ...(last ? { warn: { level: "critical" as const, words: "The Wainriders are on their last stage: going through it loses the game" } } : {}),
      limitWords: wainridersLimitWords(view.points),
      cardId: stage.id,
      note: wainridersDamageWords(nameOf(stage.code), stage.damage, view.points, last),
    });
  }
  const current = game.questStage ? game.cards[game.questStage] : undefined;
  const test = current ? testOf(ctx, current.code) : null;
  if (current && test) {
    const need = required(game, { base: 1, perStageDone: true });
    const done = heldAmount(game, "table", "circuitDoneRound");
    const ledge = need - 1 - done;
    const last = flagged(game, "table", "racePassed") ? "passed" : flagged(game, "table", "raceFailed") ? "failed" : null;
    dials.push({ id: "need", testID: "wainriders-need", label: "Need", name: `Results the racing ${test.stat} test of ${nameOf(current.code)} needs:`, value: need, cardId: current.id, note: needWords(test.stat, test.result, need, done, ledge, last) });
  }
  return dials;
}

/** Each living seat's mark while Wainrider Champion is considered engaged with it (The Challengers at The Wainriders' stage); none otherwise and in any other scenario. */
export function wainridersHands(game: ScenarioState): readonly HandMark[] {
  if (game.scenarioId !== SCENARIO) return [];
  const champion = championOf(game);
  if (!champion) return [];
  const engaged = consideredEngagedSeats(game, champion.id, livingSeats(game));
  return engaged.map((seat) => ({ seat, label: championMarkLabel(game.seatCount > 1 ? seat : null), note: championMarkWords(game.seatCount, seat) }));
}

/** Wainrider Champion's preview line while it is considered engaged. Null for any other card or scenario, or while it is not engaged. */
export function wainridersDetail(game: ScenarioState, cardId: string): string | null {
  const card = game.cards[cardId];
  if (game.scenarioId !== SCENARIO || card?.code !== CHAMPION || card.zone !== "staging") return null;
  const engaged = consideredEngagedSeats(game, cardId, livingSeats(game)).map((seat) => seatWho(game, seat));
  return engaged.length > 0 ? championCardWords(engaged) : null;
}
