// Rules: rr.attachment-cards, rr.quest-advancement, rr.in-play-and-out-of-play, faq.enemy-attacks-outside-combat (data/rules/entries.json). The verbs of Secrets of the Old Forest (catalog/families/fellsummer/oldforest.ts).
import type { Instruction, InstructionOf } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { fromEncounterDeck, printedOf } from "../../../core/printed.ts";
import { inPlay, updateCard, type ScenarioState } from "../../../core/state.ts";
import { cardsUnder } from "../../../core/under.ts";
import { attachTo, moveCard, stackUnder } from "../../../core/zones.ts";
import { frameScope } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { lastPicked } from "../../../interpret/player-verbs.ts";
import { queueEvent } from "../../../windows/queue.ts";
import type { Focus } from "../../index.ts";
import { queueFront } from "../../play/refs.ts";
import { attackNowFromStaging } from "../../south/watcher.ts";

type Verb<Name extends Instruction["verb"]> = InstructionOf<Name>;

// The explored card goes from the encounter discard pile onto the card with the title `to`, wherever that lies; it stays there when the host leaves play only to be discarded.
function attachExplored(state: ScenarioState, instruction: Verb<"OldforestAttachExplored">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const subject = frameScope(state, focus.seat, focus.sourceId).subject;
  const host = Object.values(state.cards).find((card) => printedOf(ctx.cards, card.code).name === instruction.to);
  if (!subject || !host || state.cards[subject]?.zone !== "encounterDiscard") return state;
  let next = attachTo(moveCard(state, subject, { zone: "attached" }), subject, host.id);
  next = updateCard(next, subject, { face: "up", controller: null, asAttachment: "discard" });
  if ((next.cards[host.id]?.attachments.length ?? 0) < instruction.advanceAt) return next;
  return queueFront(next, [{ instruction: { verb: "AdvanceStage" }, seat: focus.seat, chosen: null }]);
}

// The picked ally leaves play and lies facedown under the source. A player's ally keeps its owner; an encounter card's ally has none.
function holdAlly(state: ScenarioState, focus: Focus, ctx: ReduceContext): ScenarioState {
  const id = lastPicked(state);
  const ally = id ? state.cards[id] : undefined;
  const source = focus.sourceId ? state.cards[focus.sourceId] : undefined;
  if (!ally || !source || !inPlay(source.zone) || !inPlay(ally.zone)) return state;
  const owner = fromEncounterDeck(printedOf(ctx.cards, ally.code)) ? undefined : (ally.owner ?? ally.controller ?? undefined);
  return stackUnder(state, id, source.id, { owner, face: "down" });
}

function returnAllies(state: ScenarioState, instruction: Verb<"OldforestReturnAllies">, focus: Focus, ctx: ReduceContext): ScenarioState {
  let next = state;
  for (const id of focus.sourceId ? cardsUnder(state, focus.sourceId) : []) {
    const card = next.cards[id];
    if (!card) continue;
    const printed = printedOf(ctx.cards, card.code);
    const owner = card.owner ?? null;
    const gone = owner != null && next.seats[owner]?.eliminated === true;
    if (instruction.discard || gone) {
      next = updateCard(moveCard(next, id, fromEncounterDeck(printed) || owner == null ? { zone: "encounterDiscard" } : { zone: "discard", seat: owner }), id, { face: "up", owner: undefined });
      continue;
    }
    const seat = owner ?? next.firstPlayer;
    next = updateCard(moveCard(next, id, { zone: "play", seat }), id, { face: "up", exhausted: true, owner: undefined });
    next = queueEvent(next, { trigger: "enteredPlay", seat, cardId: id });
  }
  return next;
}

export function run(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    // The two markers: the printed card and the lent records do their work.
    case "OldforestEnemyLocations":
    case "OldforestGainsAttachedText":
      return state;
    case "OldforestAttachExplored":
      return attachExplored(state, instruction, focus, ctx);
    case "OldforestHoldAlly":
      return holdAlly(state, focus, ctx);
    case "OldforestReturnAllies":
      return returnAllies(state, instruction, focus, ctx);
    case "OldforestActiveAttacks": {
      const id = state.activeLocation;
      const card = id ? state.cards[id] : undefined;
      if (!id || !card || printedOf(ctx.cards, card.code).alsoLocation !== true) return state;
      return attackNowFromStaging(state, id, state.firstPlayer, ctx, steps, { shadow: true });
    }
    default:
      return null;
  }
}
