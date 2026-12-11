import type { Effect } from "../../../src/catalog/boundary.ts";
import { EFFECTS } from "../../../src/effects/index.ts";
import type { ScenarioState } from "../../../src/rules/core/state.ts";
import { settle } from "../../../src/rules/engine/machine.ts";
import { syncConstants } from "../../../src/rules/interpret/constants.ts";
import { IntentRefused } from "../scene.ts";
import { finish, idOf, legalIntents, send, tableFromLayout, type Layout, type LayoutTable, type Run } from "../scene-kit.ts";
import type { PlayerIntent } from "../../../src/rules/engine/reduce.ts";

// Test helper. The Travel phase of The Glittering Caves as the app opens it for a player: the window in which the Travel Actions of the caves and of the stage are offered (a Trigger intent), the action taken with real intents, and the
// questions it opens answered in order. A test that needs a Trigger that is not offered fails on its expectation, as a refused intent does.

export type CavesRun = { made: LayoutTable; run: Run };

/** The table of a layout at the action window of the Travel phase, built on the records given (the shared list by default). The quest stage is the first stage unless the layout names another. */
export function atTravel(layout: Layout, effects: readonly Effect[] = EFFECTS, extra: readonly string[] = []): CavesRun {
  const made = tableFromLayout("the-glittering-caves", { stage: "304142", phase: "Travel", caves: {}, ...layout } as Layout, { effects, ...(extra.length > 0 ? { extra } : {}) });
  const state = { ...syncConstants(made.state, made.ctx), phase: "Travel" as const, window: { kind: "pass" } as never, mode: "travel" as const };
  return { made, run: { state: settle(state, made.ctx, []), steps: [] } };
}

/** The Trigger intents the table offers for the card with the code, in the order the engine lists them. */
export function triggersOf({ made, run }: CavesRun, code: string): PlayerIntent[] {
  const id = idOf(run.state, code);
  return legalIntents(run.state, made.ctx).filter((intent) => intent.type === "Trigger" && intent.cardId === id) as PlayerIntent[];
}

/** The answers a question takes: the option that is the answer, or the option whose card has that code; the first option when the queue is empty. */
function pickFrom(answers: string[]): (state: ScenarioState) => string {
  return (state) => {
    if (state.window?.kind !== "choose") return "";
    const asked = answers.shift();
    return state.window.options.find((option) => option === asked) ?? state.window.options.find((option) => state.cards[option]?.code === asked) ?? state.window.options[0] ?? "";
  };
}

/** The player takes the card's Travel Action (the first Trigger it is offered, or the one of `effectId`) and answers its questions in order. Throws when none is offered. */
export function takeAction(at: CavesRun, code: string, answers: readonly string[] = [], effectId?: string): Run {
  const intents = triggersOf(at, code).filter((intent) => effectId == null || (intent.type === "Trigger" && intent.effectId === effectId));
  const [intent] = intents;
  if (!intent) throw new IntentRefused({ type: "Trigger", cardId: idOf(at.run.state, code), effectId: effectId ?? `${code}:action:1` } as PlayerIntent, "no Travel Action of this card is offered");
  return finish(send(at.run, intent, at.made.ctx), at.made.ctx, pickFrom([...answers]));
}

/** The cave card of a code and its damage, progress and clue cards in a state. */
export const caveOf = (state: ScenarioState, code: string) => state.cards[idOf(state, code)];
