// Rules: alep.revealing-the-siege-of-erebor (data/rules/entries.json); the stage marks printed in the bottom-right box of each enemy and location of 502010 to 502027 (read from the pictures, docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md, Readings).
// An encounter card revealed in The Siege of Erebor is added to the staging area of the stage its box names, after any player interacts with it as normal; a card whose stage is not in play is discarded without its effects and deals 2 damage to the eastmost main quest.
import type { EngineStep } from "../../../core/intents.ts";
import { ruleCause } from "../../../core/cause.ts";
import { placeDamage } from "../../../core/damage.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { stageHead, stageIndexes } from "./areas.ts";

/** The stage mark of each card: a stage number (2 The Eastern Defenses, 3 The Riverlands, 4 Dale, 5 Erebor) or the eastmost stage in play. */
export const STAGE_MARK: Readonly<Record<string, number | "eastmost">> = {
  "502010": 4, "502011": 5, "502012": "eastmost", "502013": "eastmost", "502014": "eastmost", "502015": "eastmost", "502016": "eastmost",
  "502017": 3, "502018": 5, "502019": 4, "502020": 2, "502021": 3, "502022": 3, "502023": 3, "502024": 4, "502025": 4, "502026": 5, "502027": 5,
};

/** The index of the stage in play with this number, or null when it left play. */
export function stageWithNumber(state: ScenarioState, num: number): number | null {
  return stageIndexes(state).find((index) => state.siege?.stages[index]?.num === num) ?? null;
}

/** The index of the eastmost stage in play, or null with none. */
export function eastmostStage(state: ScenarioState): number | null {
  return stageIndexes(state).at(-1) ?? null;
}

/** The reveal hook: the card goes to its marked stage; with that stage out of play the table discards it with no effect and the eastmost main quest takes 2 damage. */
export function placeByMark(state: ScenarioState, id: string, ctx: ReduceContext, steps: EngineStep[] = []): ScenarioState {
  const card = state.cards[id];
  const mark = card ? STAGE_MARK[card.code] : undefined;
  if (!state.siege || !card || mark == null || card.zone !== "staging") return state;
  const index = mark === "eastmost" ? eastmostStage(state) : stageWithNumber(state, mark);
  if (index != null) return moveCard(state, id, { zone: "staging", area: stageHead(state, index) });
  const last = eastmostStage(state);
  const quest = last == null ? null : (state.siege.stages[last]?.quest ?? null);
  const hurt = quest ? placeDamage(state, quest, 2, ctx.cards, steps, "quest", ruleCause("alep.revealing-the-siege-of-erebor")) : state;
  return { ...hurt, modifiers: [...hurt.modifiers, { instanceId: id, sourceId: id, stat: "watchDiscard", amount: 1, until: "endOfRound" }] };
}
