// Rules: alep.multiple-stages, alep.west-and-east, rr.damage (data/rules/entries.json); ledger lines 502001:A:1, 502002:A:1, 502006:A:1, 502006:A:2 (docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md, Table).
//
// The pieces The Siege of Erebor's cards hold on the table, as top-bar dials: "Stages", whose panel draws the stages in play as one row of tiles from the west (Erebor) to the east (The Eastern Defenses), each with its main quest, the damage on it, the
// threat in its staging area and the players at it, and under the row the active location and staging cards of each stage; and "North", the progress tokens on Hold the North against the 8 that win (a goal dial) with the enemy count that also decides it.
// The engine decided every number (`state.siege`, the cards' damage and progress, `stagingThreat`, `enemiesInPlay`); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { seatsAt, siegeViewOf, stageHead, stageIndexes, stageIndexOf } from "../../../rules/families/alep-standalone/siege/areas.ts";
import { damageLimit, enemiesInPlay, fewerEnemiesThanStages, HOLD_GOAL, HOLD_THE_NORTH } from "../../../rules/families/alep-standalone/siege/hooks.ts";
import { easternAssaultIn } from "../../../rules/families/alep-standalone/siege/choose.ts";
import { actingSeat } from "../../store/selectors.ts";
import { stagingThreat } from "../../../rules/quest/quest.ts";
import type { DialGrid, DialList, GridCell, GridMark, TableDial } from "../dials.ts";

import { holdNote, holdLimitWords, holdNearWords, stageLine, stageWords, stagesLegend, STAGES_TITLE, stagesNote, tileWords, seatWord, nearLimitWords } from "./erebor-words.ts";

/** What the table shows of one stage in play. */
export type StageFacts = { index: number; num: number; quest: string; name: string; damage: number; limit: number | null; shown: boolean; threat: number; active: string | null; staging: readonly string[]; players: readonly number[] };

/** The stages in play, west to east, empty ones included; an empty list in any other game. */
export function stageFacts(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): StageFacts[] {
  const siege = game.siege;
  if (!siege) return [];
  return stageIndexes(game).flatMap((index): StageFacts[] => {
    const stage = siege.stages[index];
    const quest = stage?.quest;
    if (!stage || !quest) return [];
    const view = siegeViewOf(game, stageHead(game, index));
    // The table shows the stage of the acting player (a peek at another player is the screen's and moves no mark).
    const shown = stageIndexOf(game, actingSeat(game)) === index;
    return [{ index, num: stage.num, quest, name: nameOf(game.cards[quest]?.code ?? ""), damage: game.cards[quest]?.damage ?? 0, limit: damageLimit(game, ctx.effects), shown, threat: stagingThreat(view, ctx.cards), active: stage.active, staging: stage.staging, players: seatsAt(game, index) }];
  });
}

/** A main quest one damage short of its limit, or past it. */
const nearLimit = (facts: StageFacts): boolean => facts.limit != null && facts.damage >= facts.limit - 1;

const cardName = (game: ScenarioState, nameOf: (code: string) => string, id: string): string => nameOf(game.cards[id]?.code ?? "");

function cellOf(game: ScenarioState, nameOf: (code: string) => string, facts: StageFacts, at: number, count: number): GridCell {
  const marks: GridMark[] = [];
  const two = game.seatCount > 1;
  for (const seat of facts.players) marks.push({ kind: "here", text: seatWord(seat, two) });
  // The damage on the main quest against the damage that abandons it; one short of it the mark is boxed.
  marks.push({ kind: "damage", text: facts.limit == null ? String(facts.damage) : `${facts.damage}/${facts.limit}`, ...(nearLimit(facts) ? { warn: true as const } : {}) });
  if (facts.shown) marks.push({ kind: "shown", text: "Shown" });
  marks.push({ kind: "threat", text: `Threat ${facts.threat}` });
  const active = facts.active ? cardName(game, nameOf, facts.active) : null;
  return { id: facts.quest, name: `${facts.name} ${facts.num}`, marks, edges: { N: 0, E: 0, S: 0, W: 0 }, searched: false, words: tileWords(facts.name, facts.num, at, count, facts.damage, facts.limit, facts.shown, facts.threat, active, facts.players.map((seat) => seatWord(seat, two)), facts.staging.length) };
}

/** The stages as the panel draws them: one row, the westmost first. Null in another game or before the stages are built. */
export function stagesGrid(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): DialGrid | null {
  const facts = stageFacts(game, ctx, nameOf);
  if (facts.length === 0) return null;
  return { cols: facts.length, cells: facts.map((one, at) => cellOf(game, nameOf, one, at, facts.length)), legend: stagesLegend(game.seatCount > 1), cellId: "siege-stage", noun: "stage" };
}

function holdOf(game: ScenarioState): { id: string; progress: number } | null {
  const hold = Object.values(game.cards).find((card) => card.code === HOLD_THE_NORTH && card.zone === "modeCard");
  return hold ? { id: hold.id, progress: hold.progress } : null;
}

/** The Stages dial and the North dial. Empty in any other game. */
export function ereborDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  const facts = stageFacts(game, ctx, nameOf);
  if (facts.length === 0) return [];
  const grid = stagesGrid(game, ctx, nameOf);
  const two = game.seatCount > 1;
  const lines: DialList[] = [{ heading: "Stages, west to east", lines: facts.map((one, at) => stageLine(one.name, one.num, at, facts.length, one.damage, one.limit, one.shown, one.threat, one.active ? cardName(game, nameOf, one.active) : null, one.players.map((seat) => seatWord(seat, two)), one.staging.map((id) => cardName(game, nameOf, id)))) }];
  const close = facts.filter(nearLimit);
  const assault = easternAssaultIn(game);
  const dials: TableDial[] = [
    {
      id: "stages",
      testID: "erebor-stages",
      label: "Stages",
      short: "Stages",
      name: "Stages in play:",
      title: STAGES_TITLE,
      value: facts.length,
      note: stagesNote(facts.map((one) => ({ name: one.name, num: one.num })), assault != null),
      // One short of the damage that abandons a main quest, the dial wears the near edge and its panel opens on the words.
      ...(close.length > 0 ? { warn: { level: "near" as const, words: nearLimitWords(close.map((one) => ({ name: one.name, damage: one.damage, limit: one.limit ?? 0 }))) } } : {}),
      // Eastern Assault lies outside the stages: the panel shows its card.
      ...(assault ? { cardId: assault } : {}),
      ...(grid ? { grid } : {}),
      lists: lines,
      said: `${STAGES_TITLE}. ${facts.map((one, at) => stageWords(one.name, one.num, at, facts.length, one.damage, one.limit, one.threat)).join(" ")}`,
    },
  ];
  const hold = holdOf(game);
  if (hold) {
    const enemies = enemiesInPlay(game, ctx);
    const blocked = hold.progress >= HOLD_GOAL && !fewerEnemiesThanStages(game, ctx);
    dials.push({
      id: "north",
      testID: "erebor-north",
      label: "North",
      name: `Progress on ${nameOf(HOLD_THE_NORTH)}:`,
      value: hold.progress,
      limit: HOLD_GOAL,
      // A goal dial keeps its accent look whatever it warns (`dialLook`, chrome/threat-dial.tsx): while the warning is due the dial is a plain one with the limit and wears the warning's edge, as the Mounts dial does.
      ...(blocked ? {} : { goal: true as const }),
      ...(blocked ? { warn: { level: "near" as const, words: holdNearWords(enemies, facts.length) } } : {}),
      limitWords: holdLimitWords,
      note: holdNote(hold.progress, enemies, facts.length),
      cardId: hold.id,
    });
  }
  return dials;
}
