// Rules: rr.forced, rr.cannot (data/rules/entries.json); ledger lines 308023:A:1 to B:3, 308020:A:1. Control the Town and Bree Crowd: one side of each is up, Bree's or the Wolf-cult's, and the two turn over together.
import { ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { raiseThreat } from "../../../core/keywords.ts";
import { recordCode } from "../../../../catalog/effect-index.ts";
import { sideBCode } from "../side-b.ts";
import { flagged, livingSeats, updateCard, type CardInstance, type ScenarioState } from "../../../core/state.ts";
import { placeProgress } from "../../../interpret/effect-verbs.ts";
import { namedInPlay } from "../../misc/amounts.ts";
import { characters } from "../../../combat/combat.ts";
import { hitPointsLeft } from "../../../core/modified-stat.ts";
import { progressRoom } from "../../south/locations.ts";
import { constantVerbCodes } from "../../../interpret/constant-records.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { effectsOfCard } from "../../misc/text.ts";

const BREE_CROWD = "308022";
const SHORTFALL_LINE = { effect: "308023:constant:4", line: "308023:B:2" } as const;

/** "When a card effect would remove more progress tokens from this quest than there are on it, each player also raises their threat by 1" (308023:B:2): called by takeProgressOff before it takes what there is. */
export function breeShortfall(state: ScenarioState, cardId: string, amount: number, steps: EngineStep[]): ScenarioState {
  const card = state.cards[cardId];
  if (!card || amount <= card.progress || !flagged(state, cardId, "breeShortfall")) return state;
  return livingSeats(state).reduce((next, seat) => raiseThreat(next, seat, 1, steps, SHORTFALL_LINE), state);
}

/** The progress the side now up places on itself (BreeTownArrives), with the record that says so. */
function arrival(state: ScenarioState, ctx: ReduceContext, town: CardInstance): { progress: number; record: string; line: string } | null {
  for (const effect of effectsOfCard(state, ctx, town)) {
    for (const instruction of effect.instructions) {
      if (instruction.verb === "BreeTownArrives") return { progress: instruction.progress, record: effect.id, line: effect.lines[0] ?? "" };
    }
  }
  return null;
}

/** Turns the Town and Bree Crowd over: the Town loses its progress and takes the arrival progress of the side that comes up. Nothing while it cannot be flipped. */
export function flipTown(state: ScenarioState, id: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const town = state.cards[id];
  if (!town || flagged(state, "table", "breeTownLocked")) return state;
  const face = town.face === "B" ? "A" : "B";
  const cause = ruleCause("rr.forced");
  if (town.progress > 0) steps.push({ kind: "progress", targetId: id, amount: -town.progress, cause });
  steps.push({ kind: "flipsOver", cardId: id, cause });
  let next = updateCard(state, id, { face, progress: 0 });
  const arrives = arrival(next, ctx, next.cards[id]!);
  if (arrives) {
    steps.push({ kind: "progress", targetId: id, amount: arrives.progress, cause: { effect: arrives.record, line: arrives.line } });
    next = updateCard(next, id, { progress: arrives.progress });
  }
  const crowd = next.staging.find((other) => recordCode(next.cards[other]?.code ?? "") === BREE_CROWD);
  if (!crowd) return next;
  steps.push({ kind: "flipsOver", cardId: crowd, cause });
  return updateCard(next, crowd, { face, code: face === "B" ? sideBCode(BREE_CROWD) : BREE_CROWD });
}

/** The settle sweep: a Bree side with no progress flips at once (308023:A:2). Only after Setup, which places the first 6 after the card is in the staging area. */
export function flipEmptyTown(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (state.round < 1 || state.lost || state.stageCleared) return state;
  const codes = constantVerbCodes(ctx, "BreeFlipWhenEmpty");
  if (codes.size === 0) return state;
  const id = state.staging.find((one) => {
    const card = state.cards[one];
    return card != null && card.progress === 0 && codes.has(card.code) && effectsOfCard(state, ctx, card).some((effect) => effect.instructions.some((instruction) => instruction.verb === "BreeFlipWhenEmpty"));
  });
  return id ? flipTown(state, id, ctx, steps) : state;
}


const TOWN_NAME = "Control the Town";

/** Whether Control the Town can hold more progress: the Bree side keeps at most 10 (308023:A:1), the Wolf-cult side has no cap. */
export function townTakes(state: ScenarioState, ctx: ReduceContext): boolean {
  const id = namedInPlay(state, TOWN_NAME, ctx);
  return id != null && progressRoom(state, id, ctx.cards) > 0;
}

/** BreePlaceOnTown: the active location takes what it can, the rest goes on the Town (mec108.side-quests-in-play, faq.legolas-active-location; 308028:A:1, 308030:A:3). */
export function placeOnTown(state: ScenarioState, amount: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const active = state.activeLocation;
  const onLocation = active ? Math.min(amount, progressRoom(state, active, ctx.cards)) : 0;
  const next = active && onLocation > 0 ? placeProgress(state, active, onLocation, ctx, steps) : state;
  const id = namedInPlay(next, TOWN_NAME, ctx);
  return id != null && amount > onLocation ? placeProgress(next, id, amount - onLocation, ctx, steps) : next;
}

/** Whether the first player's characters can take as much damage as the Town holds progress: "either removes X progress ..., or deals X damage among characters they control" takes an option that can be done in full over one that cannot (308033:A:1; docs/scenarios/fell-summer/strange-news-in-bree.md). */
export function townDamageFits(state: ScenarioState, ctx: ReduceContext): boolean {
  const town = state.cards[namedInPlay(state, TOWN_NAME, ctx) ?? ""];
  const room = characters(state, state.firstPlayer, ctx.cards)
    .filter((id) => !flagged(state, id, "cannotTakeDamage"))
    .reduce((total, id) => total + (state.cards[id] ? hitPointsLeft(state, state.cards[id], ctx.cards) : 0), 0);
  return room >= (town?.progress ?? 0);
}
