// Rules: rr.objective-cards, rr.replacement-effects, rr.forced, rr.destroy, rr.quest-advancement (data/rules/entries.json); ledger lines 306193:A:1, 306193:B:1, 306194:A:2, 306192:A:3, 306206:A:1, 306208:B:1, 306208:B:3 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Table).
// The banner groups one intent of Blood in the Isen tells: the tokens placed on and removed from the Fords objective (the engine's `fordsTokens` steps, with the tax and the cap that cut a placement and the token that went to Ealdwulf), Grimrede moved to another
// player and back, Grimrede destroyed with the stage that follows, and the enemies Chaos and Confusion made resolve a second time. Nothing here changes a number. Empty in any other scenario. Pure.
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { chaosWords, fordsStepWords, fordsTitle, grimredeDestroyedWords, grimredeMovesWords } from "../../words/scenarios/blood-in-the-isen/steps.ts";

import { GRIMREDE, live } from "./isen.ts";

type Beat = { rank: number; title: string; tone: "good" | "bad" | "plain"; lines: readonly string[] };

/** The groups the intent tells, or none in any other scenario. `nameOf` names a card by its id. */
export function isenBeats(before: ScenarioState, after: ScenarioState, nameOf: (cardId: string) => string, steps: readonly EngineStep[]): readonly Beat[] {
  if (!live(after)) return [];
  const beats: Beat[] = [];
  const tokens = steps.flatMap((step) => (step.kind === "fordsTokens" ? [step] : []));
  const objective = tokens[0];
  if (objective) beats.push({ rank: 7, title: fordsTitle(nameOf(objective.cardId)), tone: "plain", lines: tokens.map((step) => fordsStepWords(step, nameOf(step.cardId), step.to ? nameOf(step.to) : null)) });
  const grimrede = Object.values(after.cards).find((card) => card.code === GRIMREDE)?.id;
  const engaged = steps.flatMap((step) => (step.kind === "engage" && step.enemyId === grimrede ? [step.seat] : []));
  if (grimrede && engaged.length > 1) beats.push({ rank: 6, title: nameOf(grimrede), tone: "plain", lines: [grimredeMovesWords(nameOf(grimrede), engaged, after.seatCount)] });
  const destroyed = steps.some((step) => step.kind === "destroy" && step.targetId === grimrede);
  if (grimrede && destroyed) {
    // The stage that advances is the one that was up before the intent (the `advance` step names the stage that arrives).
    const advanced = steps.some((step) => step.kind === "advance") && before.questStage != null;
    beats.push({ rank: 2, title: nameOf(grimrede), tone: "good", lines: [grimredeDestroyedWords(nameOf(grimrede), advanced && before.questStage ? nameOf(before.questStage) : null)] });
  }
  const repeated = after.modifiers.filter((modifier) => modifier.stat === "chaosRepeated" && !before.modifiers.some((held) => held.stat === "chaosRepeated" && held.instanceId === modifier.instanceId)).map((modifier) => nameOf(modifier.instanceId));
  if (repeated.length > 0) beats.push({ rank: 7, title: "Chaos and Confusion", tone: "bad", lines: [chaosWords([...new Set(repeated)])] });
  return beats;
}
