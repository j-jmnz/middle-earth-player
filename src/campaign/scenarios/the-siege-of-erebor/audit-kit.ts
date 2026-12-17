// The tables and helpers the audit tests of The Siege of Erebor share (audit-stages.test.ts, audit-cards.test.ts).
import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { updateCard } from "../../../rules/core/state.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { fightEnemy, finish, idOf, legalIntents, revealFromTop, send, start, tableFromLayout, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";

export const ID = "the-siege-of-erebor";
export const STAGES = ["502002", "502003", "502004", "502005"] as const;
// Stage indexes count from the west: 0 Erebor, 1 Dale, 2 The Riverlands, 3 The Eastern Defenses.
export const EREBOR = 0;
export const DALE = 1;
export const RIVERLANDS = 2;
export const EASTERN = 3;

export const table = (layout: Layout, effects: readonly Effect[] = EFFECTS, extra?: readonly string[]) => tableFromLayout(ID, { stages: STAGES, ...layout }, { effects, ...(extra ? { extra } : {}) });
// The run without the line's records takes the first option of a choice nobody asks for (lenient), as a card-spec row does.
export const play = (layout: Layout, act: Parameters<typeof playedLayout>[2], effects: readonly Effect[] = EFFECTS) => playedLayout(ID, layout.stages ? layout : { stages: STAGES, ...layout }, act, effects, effects !== EFFECTS);
export const damageOn = (state: ScenarioState, stage: number): number => state.cards[state.siege!.stages[stage]!.quest!]!.damage;
export { stagingCodes } from "../../../../test/scenarios/the-siege-of-erebor/lines-kit.ts";
export const one = (state: ScenarioState, code: string) => state.cards[idOf(state, code)]!;
export const stat = (made: ReturnType<typeof table>, id: string, which: Parameters<typeof modifiedStat>[2]): number => modifiedStat(made.state, made.state.cards[id]!, which, made.ctx.cards);


export const fight = (shadow: string, enemy: string, layout: Layout, effects: readonly Effect[], pick?: (state: ScenarioState) => string) =>
  fightEnemy((made: Layout) => table(made, effects), shadow, enemy, { stages: STAGES, ...layout } as Layout, pick ? { pick } : {});


// A quest success at the stage of the active location `code` (`before` progress tokens, one short of its quest points, lie on it) explores it; its Response is then used. Returns the table's state when the Response is not offered.
export function exploredByQuest(layout: Layout, code: string, effects: readonly Effect[], before = 4): { made: ReturnType<typeof table>; run: Run } {
  const made = table(layout, effects);
  const id = one(made.state, code).id;
  let run = send(send(start(updateCard(made.state, id, { progress: before })), { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx), { type: "Pass" }, made.ctx);
  for (let guard = 0; guard < 12; guard += 1) {
    const intents = legalIntents(run.state, made.ctx);
    const used = intents.find((intent) => intent.type === "Trigger" && intent.cardId === id);
    if (used && used.type === "Trigger") return { made, run: finish(send(run, { ...used, payments: layout.heroResources ? [{ heroId: made.hero, amount: layout.heroResources }] : [] }, made.ctx), made.ctx) };
    if (run.state.window?.kind === "choose") run = finish(run, made.ctx);
    else if (run.state.phase !== "Quest") break;
    else run = send(run, intents.find((intent) => intent.type === "Pass") ?? { type: "Pass" }, made.ctx);
  }
  return { made, run };
}
export const revealAfter = (made: ReturnType<typeof table>, run: Run, code: string): ScenarioState => {
  const steps: EngineStep[] = [];
  return finish({ state: revealFromTop({ ...run.state, mode: "stopped", window: null }, made.ctx, code, steps).state, steps }, made.ctx).state;
};

