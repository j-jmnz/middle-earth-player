// Rules: rr.step-3-4, rr.quest-advancement, rr.discard-pile-and-victory-display, mec108.side-quests-in-play (data/rules/entries.json).
// A side quest in the staging area, encounter or player (The Lost Realm rules), is a quest card: the characters quest on the current quest as a whole (one comparison of all the committed Willpower with the staging threat, families/wilderland/night-quest.ts
// places the surplus on a side quest that is the current quest), and a full one is defeated by the settle sweep (families/wilderland/night.ts defeatFullSideQuests).
import type { Cause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { modifiedStat, releaseAttachments } from "../../core/keywords.ts";
import { queueEvent } from "../../windows/queue.ts";
import { ceilingRoom } from "../eorl/ceiling.ts";
import { sideQuestHeld } from "../../interpret/restrictions.ts";
import { hasQuestPoints, printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import { noteHostDefeated } from "../attachments/hold.ts";
import { questCardDefeatedHeard } from "../quest/branch.ts";
import { releaseHeldOnDefeat } from "../angmar/hold.ts";
import { absorbFirst } from "../quest/blizzard.ts";
import { flipDefeated, flipsInto } from "../angmar/stage.ts";
import { flipToBack, flipsToBackWhenDefeated } from "../alep-standalone/flip.ts";
import { noteProgressPlaced } from "../angmar/progress.ts";
import { resolveDefeating } from "./defeating.ts";
import { addToVictory } from "./victory.ts";
import { discardsWhenDefeated } from "../nightmare/angmar.ts";
import { moveCard } from "../../core/zones.ts";

// Progress on a side quest: it takes what it needs to be full and no more; a full one is swept up by the settle sweep (families/wilderland/night.ts).
export function placeOnSideQuest(from: ScenarioState, questId: string, wanted: number, cause: Cause, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  // Progress that would be placed on a quest card first fills the sponges in the staging area (Forbidden Descent, 10101:A:1), then a replacement takes it (Snowbank, 303088:A:1).
  const { state, remaining: amount } = absorbFirst(from, questId, wanted, ctx.cards, steps);
  const quest = state.cards[questId];
  if (!quest || amount <= 0) return state;
  const points = hasQuestPoints(printedOf(ctx.cards, quest.code)) ? modifiedStat(state, quest, "questPoints", ctx.cards) : null;
  // "Cannot have more than X progress" (300070:A:2, 308023:A:1) bounds a side quest here as in the quest phase (families/eorl/ceiling.ts).
  const placed = Math.min(amount, ceilingRoom(state, questId), points == null ? Number.MAX_SAFE_INTEGER : Math.max(0, points - quest.progress));
  let next = state;
  if (placed > 0) {
    next = noteProgressPlaced(updateCard(next, questId, { progress: quest.progress + placed }), questId, placed);
    steps.push({ kind: "progress", targetId: questId, amount: placed, cause });
  }
  return next;
}

// The side quest is defeated: the cards attached to it hear it and are discarded with it, the quest itself hears it
// (`questDefeated`), and it is added to the victory display, or to its owner's discard pile when its limit is reached. A side quest whose record says "When this quest is defeated, flip it over" (10109:A:3) flips into its Clue objective in the staging area instead:
// it stays in play, so its attachments stay on it (rr.attachment-cards: an attachment is discarded only when its host leaves play, and a play restriction is checked only as it enters play).
export function defeatSideQuest(state: ScenarioState, questId: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const quest = state.cards[questId];
  if (!quest) return state;
  // "This stage cannot be defeated while the Champion is in play" (16040:A:2): a side quest whose own record bars advancing stays where it is, full, until the bar lifts (rr.cannot). The check reads any Restrict on advancing whose source is the side quest itself; such a record binds the side quest alone, the main quest stage is not held back by it.
  if (sideQuestHeld(state, ctx, questId)) return state;
  // A card the side quest holds under it in play comes back to its players (Rescue Iârion, families/angmar/hold.ts).
  const into = flipsInto(ctx, quest.code);
  // An encounter side quest is no player's card: the seat that revealed it does not control it as it leaves play, so the player cards facedown under it stay there for its own effect (09051:A:2) instead of going to a discard pile. A player side quest stays its player's.
  const heard = noteHostDefeated(printedOf(ctx.cards, quest.code).type === "encounter-side-quest" && quest.controller != null ? updateCard(state, questId, { controller: null }) : state, questId);
  // A Forced effect "when this quest is defeated" resolves while it is still in play (rr.when; 904210:A:3).
  let next = releaseHeldOnDefeat(into ? heard : releaseAttachments(heard, questId, ctx.cards, steps), questId);
  next = resolveDefeating(next, questId, ctx, steps);
  // "When this quest is defeated, place it in the encounter discard pile" (904509:A:3): the card's own order wins over the victory display.
  const toDiscard = into == null && discardsWhenDefeated(ctx, quest.code);
  // "When this quest is defeated, flip this card over and reveal it" on a card that has a side B (500016:A:2): it stays in the staging area with side B up.
  const back = flipsToBackWhenDefeated(ctx, quest.code);
  next = back ? next : placeDefeated(next, questId, ctx, into, toDiscard);
  next = queueEvent(next, { trigger: "questDefeated", seat: quest.controller, cardId: questId, subject: questId });
  // Any quest card hears that a quest card was defeated ("After a quest card is defeated", 01135:A:3).
  const heardDefeated = questCardDefeatedHeard(next, ctx) ? queueEvent(next, { trigger: "questCardDefeated", seat: null, subject: questId }) : next;
  return back ? flipToBack(heardDefeated, questId, ctx, steps) : heardDefeated;
}

// Where a defeated side quest goes once its Forced effects have resolved: it flips into its Clue objective, or goes to the encounter discard pile, or joins the victory display.
function placeDefeated(state: ScenarioState, questId: string, ctx: ReduceContext, into: ReturnType<typeof flipsInto>, toDiscard: boolean): ScenarioState {
  if (into) return flipDefeated(state, questId, into);
  if (toDiscard) {
    const discarded = updateCard(moveCard(state, questId, { zone: "encounterDiscard" }), questId, { progress: 0, committed: false });
    return { ...discarded, modifiers: state.modifiers.filter((modifier) => !(modifier.instanceId === questId && modifier.stat === "currentQuest")) };
  }
  return updateCard(addToVictory(state, questId, ctx), questId, { progress: 0, committed: false });
}
