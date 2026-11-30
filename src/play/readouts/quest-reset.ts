// Rules: sotm.reset-the-quest-deck, rr.quest-advancement, rr.objective-cards (data/rules/entries.json); ledger lines 02013:B:1, 02014:A:2.
//
// A quest deck that goes back to an earlier stage ("reset the quest deck to stage 2B", 02013:B:1) is an advance step in the engine's log (families/nightmare/dungeon.ts, returnToStage), the same step a forward advance makes. The table tells it as a
// return, not an advance: the banner's beat and the quest advance screen's overline (docs/design-system-table.md, Last move). A claimed objective that went back into the encounter deck from its hero (Signs of Gollum when its hero is damaged or
// leaves play, 02014:A:2; False Lead, 02022:A:1) makes no step at all, so the banner reads it from the two states: without it a reset reads as if a hero still held a Clue. Pure.
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import type { ReduceContext } from "../../rules/engine/reduce.ts";
import { effectsOf } from "../../rules/windows/listen.ts";
import { stagePlace } from "../../rules/families/quest/branch.ts";

/**
 * The stage the quest left when the advance step at `index` took it back to an earlier stage, or null for an advance forward. A return (returnToStage) takes the earlier stage from the cards set aside and puts the stage it leaves back in the quest
 * deck; every forward advance (a stage in order, one rolled or ordered among siblings, Mount Gundabad's shuffled deck) takes its stage from the quest deck or leaves its old stage out of it. So the step is a return when the stage it reached was not in
 * the quest deck before the intent and the stage in play before the step is in the quest deck after it, at a later place of the quest. Stage 2B defeated, stage 3 revealed with no hero holding a Clue, back to stage 2B (one intent) is a return of the second step. Separate stages
 * (Fog on the Barrow-downs' return to stage 3B) and the Stormcaller's stages are told by their own words.
 */
export function backFrom(before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[], index: number): string | null {
  const step = steps[index];
  if (step?.kind !== "advance" || step.stormcaller === true || before.separate === true) return null;
  const reached = before.cards?.[step.cardId];
  if (!reached || reached.zone === "questDeck") return null;
  const earlier = steps.slice(0, index).findLast((other) => other.kind === "advance" && other.stormcaller !== true);
  const left = earlier?.kind === "advance" ? earlier.cardId : before.questStage;
  if (left == null || left === step.cardId || after.cards?.[left]?.zone !== "questDeck") return null;
  // A rolled stage that sends the defeated one back into the quest deck (families/wilderland/random-stage.ts) moves between siblings of one place: only a lower place is a return.
  const [to, from] = [placeOf(after, step.cardId), placeOf(after, left)];
  return to != null && from != null && to < from ? left : null;
}

// The place of a stage card in the quest, siblings sharing one (stagePlace); null for a card with none, so no return is read from it.
function placeOf(state: ScenarioState, cardId: string): number | null {
  const code = state.cards[cardId]?.code;
  return (code && state.stages ? stagePlace(state, code)?.at : undefined) ?? null;
}

/** An advance step the table keeps in the round's log, marked when it was a return (`stampBack`): the log tells it as the banner does. */
export type BackStep = EngineStep & { back?: true };

/** The steps with each advance that was a return marked `back`, read from the two states when the intent is accepted (as store/counted.ts stamps the quest's stat). The same steps when none was. */
export function stampBack(steps: readonly EngineStep[], before: ScenarioState, after: ScenarioState): readonly EngineStep[] {
  const marked = steps.map((step, index): BackStep => (step.kind === "advance" && backFrom(before, after, steps, index) != null ? { ...step, back: true } : step));
  return marked.some((step, index) => step !== steps[index]) ? marked : steps;
}

/** Whether a kept step is an advance that was a return. */
export const isBackStep = (step: EngineStep): boolean => step.kind === "advance" && "back" in step && step.back === true;

/** The banner's beat for the advance step at `index` when it is a return: "The quest goes back" over "On the Trail sends the quest back to stage 2: A New Terror Abroad", numbered as the quest advance screen numbers it (stagePlace). Its rank leads the banner: the return is what the intent did, ahead of the quest result. Null for an advance forward. `name` names a card by its instance. */
export function backBeat(before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[], index: number, name: (cardId: string) => string): { rank: number; title: string; text: string } | null {
  const step = steps[index];
  const left = backFrom(before, after, steps, index);
  if (step?.kind !== "advance" || left == null) return null;
  const code = after.cards[step.cardId]?.code;
  const place = code ? stagePlace(after, code) : null;
  return { rank: -1, title: BACK_TITLE, text: `${name(left)} sends the quest back to ${place ? `stage ${place.at}: ` : ""}${name(step.cardId)}` };
}

export const BACK_TITLE = "The quest goes back";

/** The quest advance screen's overline for a stage the quest went back to: "Back to stage 2 of 3". */
export const backEyebrow = (stageWords: string): string => `Back to ${stageWords.charAt(0).toLowerCase()}${stageWords.slice(1)}`;

/**
 * The words the quest advance screen puts first under a stage the quest went back to from the stage `from`: the printed sentence of that stage that sends the quest back ("If there are ever no heroes with Clue objectives attached in play, reset the
 * quest deck to stage 2B", 02013:B:1), read from its ReturnToStage record and the ledger (`line`), then "The quest goes back to this stage, with no progress on it". No closing period: the screen joins the stage's own detail after it.
 */
export function backDetail(game: ScenarioState, ctx: ReduceContext, from: string, line: (id: string) => string | null): string {
  const code = game.cards[from]?.code;
  const record = code ? effectsOf(ctx, code).find((effect) => effect.instructions.some((instruction) => instruction.verb === "ReturnToStage")) : undefined;
  const printed = record?.lines.map(line).find((text) => text != null) ?? null;
  const sentence = printed?.split(/(?<=\.)\s+/).find((part) => /\breset|\breturn/i.test(part))?.replace(/\.$/, "");
  return [sentence, "The quest goes back to this stage, with no progress on it"].filter((text) => text != null).join(". ");
}

/**
 * A line for each claimed objective that was attached to a hero before the intent and is in the encounter deck after it: "Signs of Gollum leaves Aragorn and goes back on top of the encounter deck" (02014:A:2), "… goes back into the encounter deck"
 * when it was shuffled in (False Lead, 02022:A:1). `name` names a card by its instance.
 */
export function objectiveBackLines(before: ScenarioState, after: ScenarioState, name: (cardId: string) => string): string[] {
  return Object.values(before.cards).flatMap((card) => {
    const host = card.host != null ? before.cards[card.host] : undefined;
    if (card.claimed !== true || card.zone !== "attached" || host?.zone !== "heroes" || after.cards[card.id]?.zone !== "encounterDeck") return [];
    return [`${name(card.id)} leaves ${name(host.id)} and goes back ${after.encounterDeck[0] === card.id ? "on top of" : "into"} the encounter deck`];
  });
}

export const OBJECTIVE_BACK_TITLE = "Back into the encounter deck";
