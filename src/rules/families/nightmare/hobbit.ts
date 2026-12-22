// Rules: rr.cannot, rr.active-location, rr.attachment-cards, rr.quest-advancement, rr.step-3-3, hob.sack-deck, hob.riddles (data/rules/entries.json); ledger lines 905507:A:1, 905508:A:1, 905601:A:2, 905602:A:1, 905607:A:1, 905708:A:1.
//
// The verbs and flags the Hobbit Nightmare decks add (src/catalog/families/nightmare.ts): Night Wanes Slow stops the owed discards of stage 2B (`StopQuestProgress`), One By One puts the Sack of a character on top of the Sack deck
// (`ReturnSackToTop`), Dark Passages makes a second active location (`AddActiveLocation`), We Hates It! attaches to Gollum wherever he is (`AttachToGollum`), and two table flags: `chooseXCap` (the most a stage's ChooseX may name) and
// `commitCharacterLimit` (the most characters a player commits to the quest).
import type { Instruction } from "../../../catalog/boundary.ts";

import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { isLocationId, printedOf, type PrintedCard } from "../../core/printed.ts";
import { cannotBecomeActive } from "../../core/active-bar.ts";
import { pileOf, withPile } from "../../core/piles.ts";
import type { ScenarioState } from "../../core/state.ts";
import { heldLeast, updateCard } from "../../core/state.ts";
import { attachTo, moveCard } from "../../core/zones.ts";
import { lastPicked } from "../../interpret/player-verbs.ts";
import { queueEvent } from "../../windows/queue.ts";
import { fireForced } from "../../windows/triggers.ts";
import { patchTop } from "../../windows/windows.ts";
import { characters } from "../../combat/combat.ts";
import { effectsOf } from "../../windows/listen.ts";
import { addTableModifier } from "../encounter/index.ts";
import { effectData } from "../encounter/moves.ts";
import type { Focus } from "../index.ts";

type Cards = ReadonlyMap<string, PrintedCard>;

/** StopQuestProgress: no more progress can be placed on the quest this phase (the progress the active location took stays). The owed discards of stage 2B stop at the card that holds this record (stopsQuestDiscards). */
export function stopQuestProgress(state: ScenarioState, focus: Focus): ScenarioState {
  return addTableModifier(state, { stat: "noQuestProgress", amount: 1, until: "endOfPhase" }, focus);
}

/** Whether a card with this code, discarded from the top of the encounter deck by the quest's progress, ends the discards that were owed (905507:A:1: "immediately stop making progress"). */
export function stopsQuestDiscards(ctx: ReduceContext, code: string): boolean {
  return effectsOf(ctx, code).some((effect) => effect.instructions.some((instruction) => instruction.verb === "StopQuestProgress"));
}

/** ReturnSackToTop: the Sack card attached to the picked character goes on top of the Sack deck (not shuffled in) and the effect's X becomes 1; with none attached nothing happens and X stays 0. */
export function returnSackToTop(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const hostId = lastPicked(state);
  const host = hostId ? state.cards[hostId] : undefined;
  const sackId = host?.attachments.find((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").traits.includes("Sack"));
  if (!sackId) return state;
  const moved = moveCard(state, sackId, { zone: "sackDeck" });
  const onTop = withPile(moved, "sackDeck", [sackId, ...pileOf(moved, "sackDeck").filter((id) => id !== sackId)]);
  const data = effectData(onTop);
  return data ? patchTop(onTop, { data: { ...data, x: 1 } }) : onTop;
}

/** AddActiveLocation: the picked location of the staging area becomes an active location beside the one there ("there are now 2 active locations", 905607:A:1): no travel, so no cost and no Travel effect; with both slots taken (faq.two-active-locations) the chosen location stays in the staging area and nothing is replaced. */
export function addActiveLocation(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = lastPicked(state);
  if (!id || state.cards[id]?.zone !== "staging" || !isLocationId(state, id, ctx.cards)) return state;
  if (state.activeLocation != null && state.secondActiveLocation != null) return state;
  if (cannotBecomeActive(state, id)) return state;
  const slot = state.activeLocation == null ? "activeLocation" : "secondActiveLocation";
  return fireForced(moveCard(state, id, { zone: slot }), { trigger: "becameActive", seat: null, cardId: id }, ctx, steps);
}

/** AttachToGollum: the source (a treachery being revealed) attaches to Gollum, in the riddle area, engaged or in the staging area; with no Gollum in the game it is discarded as any revealed treachery is. */
export function attachToGollum(state: ScenarioState, focus: Focus, ctx: ReduceContext): ScenarioState {
  const id = focus.sourceId;
  if (!id || !state.cards[id]) return state;
  const gollum = Object.values(state.cards).find((card) => card.id !== id && printedOf(ctx.cards, card.code).name === "Gollum" && (card.zone === "riddleArea" || card.zone === "engaged" || card.zone === "staging"));
  if (!gollum) return state;
  const attached = attachTo(updateCard(moveCard(state, id, { zone: "attached" }), id, { face: "up", controller: null, host: null }), id, gollum.id);
  return queueEvent(attached, { trigger: "attached", seat: null, subject: id, other: gollum.id });
}

/** The most a ChooseX may name while the card revealing it is the current quest stage and the table holds `chooseXCap` (905601:A:2); null with none. */
export function chooseXCap(state: ScenarioState, focus: Focus): number | null {
  if (state.modifiers.length === 0 || focus.sourceId == null || focus.sourceId !== state.questStage) return null;
  const cap = heldLeast(state, "table", "chooseXCap");
  return cap > 0 ? cap : null;
}

/** The most characters a player may commit and the card that sets it (`commitCharacterLimit`, 905602:A:1), or null while the table holds no limit. */
export function characterLimit(state: ScenarioState): { amount: number; source: string } | null {
  if (state.modifiers.length === 0) return null;
  const amount = heldLeast(state, "table", "commitCharacterLimit");
  if (amount === 0) return null;
  const held = state.modifiers.find((modifier) => modifier.instanceId === "table" && modifier.stat === "commitCharacterLimit" && modifier.amount === amount);
  return { amount, source: held?.sourceId ?? "" };
}

/** Whether a player already commits the most characters the table lets him (`commitCharacterLimit`, 905602:A:1): the characters he has committed, and the ones an intent adds, would be more than the limit. */
export function commitLimitFull(state: ScenarioState, seat: number, cardIds: readonly string[], cards: Cards): boolean {
  if (state.modifiers.length === 0) return false;
  const limit = heldLeast(state, "table", "commitCharacterLimit");
  if (limit === 0) return false;
  const counted = new Set([...cardIds, ...characters(state, seat, cards).filter((id) => state.cards[id]?.committed)]);
  return counted.size > limit;
}

/** Whether a card's encounter set is the set a record names: the Nightmare deck's cards of a set carry its name and "Nightmare" ("The Great Goblin Nightmare" shuffles in with "The Great Goblin" at stage 3A of Over the Misty Mountains Grim, 905605:A:1). */
export function inSet(cardSet: string | null | undefined, set: string): boolean {
  return cardSet === set || cardSet === `${set} Nightmare`;
}

/** The nightmare family's runner for the Hobbit verbs: null when the verb is not one of them. */
export function runHobbit(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "StopQuestProgress":
      return stopQuestProgress(state, focus);
    case "ReturnSackToTop":
      return returnSackToTop(state, ctx);
    case "AddActiveLocation":
      return addActiveLocation(state, ctx, steps);
    case "AttachToGollum":
      return attachToGollum(state, focus, ctx);
    default:
      return null;
  }
}

