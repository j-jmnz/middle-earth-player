// Test helper. Thrór's Key (132016) on a location, the way a game puts it there, and that location explored as the active location by a quest: what the tests of
// the Key's blank share (ruling 3.060; the-redhorn-gate and the-ring-goes-south lines tests). The table is built with `extra: ["132016"]` and the Key attached to its first hero stand-in.
import type { EngineStep } from "../../src/rules/core/intents.ts";
import { updateCard } from "../../src/rules/core/state.ts";
import { travelTo } from "../../src/rules/quest/quest.ts";
import { legalIntents, type PlayerIntent, type ScenarioState } from "../../src/rules/engine/reduce.ts";
import type { LayoutTable } from "./layout.ts";
import { finish, idOf, opening, revealFromTop, send, type Run } from "./scene-kit.ts";

export const THRORS_KEY = "132016";

/** The location is revealed from the encounter deck and its When Revealed effects resolve; the first player then uses the Key's Response to move it onto the location, or with `key` false passes every Response. */
export function revealUnderKey(made: LayoutTable, code: string, key = true): { state: ScenarioState; id: string } {
  const steps: EngineStep[] = [];
  const revealed = revealFromTop({ ...made.state, ...opening("Quest"), mode: "stopped", window: null }, made.ctx, code, steps);
  let run: Run = { state: revealed.state, steps };
  for (let guard = 0; guard < 10; guard += 1) {
    const offered = legalIntents(run.state, made.ctx);
    const used = key ? offered.find((intent) => intent.type === "Trigger" && intent.effectId === `${THRORS_KEY}:response:1`) : undefined;
    if (used) return { state: finish(send(run, used as PlayerIntent, made.ctx), made.ctx).state, id: revealed.id };
    const pass = offered.find((intent) => intent.type === "Pass");
    if (!pass) return key ? fail(code) : { state: run.state, id: revealed.id };
    run = send(run, pass as PlayerIntent, made.ctx);
  }
  return key ? fail(code) : { state: run.state, id: revealed.id };
}

function fail(code: string): never {
  throw new Error(`Thrór's Key's Response was not offered for ${code}`);
}

/**
 * The players travel to the location, which then holds `tokens`, with `stageProgress` on the current quest card, and quest with the two hero stand-ins until the quest is resolved. Every Response
 * offered on the way is passed, and `offered` collects the ids of the records whose Trigger was offered.
 */
export function questOnto(made: LayoutTable, state: ScenarioState, locationId: string, tokens: { damage?: number; progress?: number }, stageProgress = 0): { run: Run; offered: string[] } {
  const traveled = travelTo({ ...state, window: null }, locationId, made.ctx.cards);
  if (!traveled) throw new Error("the players could not travel to the location");
  let next = updateCard(traveled, locationId, tokens);
  if (next.questStage) next = updateCard(next, next.questStage, { progress: stageProgress });
  let run = send({ state: { ...next, ...opening("Quest") }, steps: [] }, { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
  run = send(run, { type: "Pass" }, made.ctx);
  const offered: string[] = [];
  for (let guard = 0; guard < 20; guard += 1) {
    if (run.state.window?.kind === "choose" || run.state.window?.kind === "look") run = finish(run, made.ctx);
    else {
      const intents = legalIntents(run.state, made.ctx);
      for (const intent of intents) if (intent.type === "Trigger") offered.push(intent.effectId);
      if (run.state.phase !== "Quest" || run.state.lost || run.state.mode === "travel") break;
      const pass = intents.find((intent) => intent.type === "Pass");
      if (!pass) break;
      run = send(run, pass as PlayerIntent, made.ctx);
    }
  }
  return { run, offered };
}

/** The Key's id on the table. */
export const keyOf = (state: ScenarioState): string => idOf(state, THRORS_KEY);
