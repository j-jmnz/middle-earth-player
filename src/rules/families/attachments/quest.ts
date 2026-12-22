// Rules: rr.step-3-4, rr.active-location, rr.explored, rr.quest-advancement (data/rules/entries.json).
//
// Attachments on quest cards and on locations that take quest progress: the quest cards an attachment may go on ("Attach to
// a quest card in play"), and Explorer's Almanac's "Progress from questing successfully may be placed on the attached
// location before it is placed on the current quest" (the takesProgressFirst flag, answered once each quest phase).
import type { Instruction } from "../../../catalog/boundary.ts";

import { effectCause, ruleCause } from "../../core/cause.ts";
import { stageOf } from "../breaking/areas.ts";
import { redirectProgress } from "../quest/blizzard.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { leftoverToChosen } from "../pelargir/nightmare/leftover.ts";
import { destroyCard, modifiedStat } from "../../core/keywords.ts";
import { effectsOf } from "../../windows/listen.ts";
import { hasQuestPoints, isQuestCardType, printedOf, type PrintedCard } from "../../core/printed.ts";
import { committedWillpower, stagingThreat } from "../../quest/quest.ts";
import type { Modifier, ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount, inPlay, modifierActive, updateCard } from "../../core/state.ts";
import { regionActive } from "../alep-standalone/regions/progress.ts";

// The quest cards in play an attachment may go on: the playing seat's current quest card (its own stage once stages are separate), and any other
// quest card in play (a side quest).
export function questHosts(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  const stage = stageOf(state, seat);
  const others = Object.values(state.cards)
    .filter((card) => card.id !== stage && inPlay(card.zone) && card.zone !== "questStage" && isQuestCardType(printedOf(ctx.cards, card.code).type))
    .map((card) => card.id);
  return [...(stage ? [stage] : []), ...others];
}

// The players' answer this quest phase: progress goes on the locations that may take it first.
function placingFirst(state: ScenarioState): boolean {
  return heldAmount(state, "table", "progressFirst") > 0;
}

// Each of `ids` in turn takes what it needs of the progress; a full one is explored (rr.explored). Returns the progress left.
function placeInOrder(state: ScenarioState, ids: readonly string[], amount: number, cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[]): { state: ScenarioState; remaining: number } {
  let next = state;
  let remaining = amount;
  for (const id of ids) {
    const location = next.cards[id];
    if (remaining <= 0 || !location || !hasQuestPoints(printedOf(cards, location.code))) continue;
    const points = modifiedStat(next, location, "questPoints", cards);
    const wanted = Math.min(remaining, Math.max(0, points - location.progress));
    if (wanted <= 0) continue;
    // A Blinding Blizzard takes the progress a Snow location would (families/quest/blizzard.ts).
    const redirected = redirectProgress(next, id, wanted, cards, steps);
    next = redirected.state;
    const placed = redirected.remaining;
    remaining -= wanted - placed;
    if (placed <= 0) continue;
    next = updateCard(next, id, { progress: location.progress + placed });
    steps.push({ kind: "progress", targetId: id, amount: placed, cause: ruleCause("rr.step-3-4") });
    remaining -= placed;
    if (location.progress + placed >= points) next = destroyCard(next, id, cards, steps, true);
  }
  return { state: next, remaining };
}

// Progress headed for an active location goes on each location in the staging area that holds `progressBeforeActive` first ("progress must be placed on Grim Foothills before it can be placed on
// the active location", 08052:A:3), whether a quest or a card effect places it. With no active location the line bars nothing: the progress goes on the quest (docs/scenarios/the-ring-maker/the-three-trials.md).
export function placeBeforeActive(state: ScenarioState, amount: number, cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[]): { state: ScenarioState; remaining: number } {
  if (!state.activeLocation || state.modifiers.length === 0) return { state, remaining: amount };
  return placeInOrder(state, state.staging.filter((id) => flagged(state, id, "progressBeforeActive")), amount, cards, steps);
}

// Progress from questing successfully, after the active location took its share: each location in the staging area that may
// take it (takesProgressFirst) takes what it needs, when the players said so, and a full one is explored (rr.explored).
// A location that must take it (`progressFirstRequired`: "progress must be placed on Mines of Moria before it can be placed on the current quest",
// 142052:A:1) takes it from every placement; one that may (`takesProgressFirst`) takes what the players said, from questing only.
export function progressFirstLocations(state: ScenarioState, amount: number, cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[], questing = true, before?: ScenarioState): { state: ScenarioState; remaining: number } {
  const chosen = questing && placingFirst(state);
  const ids = state.staging.filter((id) => flagged(state, id, "progressFirstRequired") || regionActive(state, id, cards) || (chosen && flagged(state, id, "takesProgressFirst")));
  const { state: next, remaining } = placeInOrder(state, ids, amount, cards, steps);
  // The Osgiliath Nightmare setup card sends what the active location could not take to the location the players chose (families/pelargir/nightmare/leftover.ts); inert unless its flag is held.
  return before ? leftoverToChosen(before, next, remaining, cards, steps, questing) : { state: next, remaining };
}

function holderOf(state: ScenarioState): Modifier | undefined {
  return state.modifiers.find((modifier) => modifier.stat === "takesProgressFirst" && modifier.amount > 0 && modifierActive(state, modifier) && state.staging.includes(modifier.instanceId));
}

// Before the quest resolves (stage-reveal.ts): when it will succeed and a location in the staging area may take its progress
// first, the controller of the card that allows it chooses, once this phase. The answer waits on the table until the phase
// ends (progressFirst: 0 asked, 1 placed first).
export function askQuestProgress(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  if (state.modifiers.some((modifier) => modifier.stat === "progressFirst" && modifierActive(state, modifier))) return null;
  const holder = holderOf(state);
  if (!holder || committedWillpower(state, ctx.cards) <= stagingThreat(state, ctx.cards)) return null;
  const source = state.cards[holder.sourceId];
  const record = source ? effectsOf(ctx, source.code).find((effect) => JSON.stringify(effect.instructions).includes('"takesProgressFirst"')) : undefined;
  const asked: ScenarioState = { ...state, window: null, modifiers: [...state.modifiers, { instanceId: "table", sourceId: holder.sourceId, stat: "progressFirst", amount: 0, until: "endOfPhase" }] };
  const choose: Instruction = {
    verb: "Choose",
    who: "actor",
    options: [
      { id: "location", instructions: [{ verb: "QuestProgressFirst", first: true }] },
      { id: "quest", instructions: [] },
    ],
  };
  return pushEffectFrame(
    asked,
    {
      frame: "ResolveEffect",
      sourceId: holder.sourceId,
      actor: source?.controller ?? state.firstPlayer,
      peril: false,
      effectId: record?.id ?? "takesProgressFirst",
      instructions: [choose],
      cancel: null,
      blockCancel: null,
      cause: record ? effectCause(record) : ruleCause("rr.step-3-4"),
    },
    steps,
  );
}

// QuestProgressFirst: the players' answer replaces the mark that they were asked.
export function answerQuestProgress(state: ScenarioState, first: boolean, sourceId: string | null): ScenarioState {
  const kept = state.modifiers.filter((modifier) => modifier.stat !== "progressFirst");
  return { ...state, modifiers: [...kept, { instanceId: "table", sourceId: sourceId ?? "table", stat: "progressFirst", amount: first ? 1 : 0, until: "endOfPhase" }] };
}
