// Rules: alep.faq-player-objectives, rr.setup (data/rules/entries.json); ledger lines 307021:A:1, 308011:A:1, 309050:A:1, 310084:A:1.
// Where a player objective lives. A deck holds it as it holds a contract, outside the deck: the deal sets it aside as its player's card. "The correct timing for putting into play player objectives comes in the very last part of Setup, but before the
// beginning of the first round" (after every Setup effect of player, encounter, quest, campaign and nightmare cards): the settle sweep puts one copy of each title into play showing side A, under the first seat whose deck held it, and
// its Setup frame resolves. Any other copy of the title stays set aside, out of the game: the FAQ example puts one Keep it Secret into play for the table, each player opting in on it (a recommended reading, docs/scenarios/alep-player-cards.md, Card types).
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, updateCard } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { pushCardEffects } from "../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { effectsOf } from "../../windows/listen.ts";

// A code the card map does not know (a test deck) is no objective.
const isObjective = (state: ScenarioState, id: string, ctx: ReduceContext): boolean => {
  const card = state.cards[id];
  return card != null && ctx.cards.get(card.code)?.type === "player-objective";
};

/** Setup: the player objectives of a seat's deck are set aside, still that player's cards (owner), before the deck is shuffled and the opening hand is drawn. */
export function dealObjectives(state: ScenarioState, seat: number, ctx: ReduceContext): ScenarioState {
  let next = state;
  for (const id of state.seats[seat]?.deck ?? []) if (isObjective(next, id, ctx)) next = updateCard(moveCard(next, id, { zone: "setAside" }), id, { owner: seat });
  return next;
}

/** The settle sweep: once the Setup of every other card is done, before the first round, the objectives go into play and their Setup resolves. */
export function putObjectivesInPlay(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (state.round !== 0 || state.mode !== "beginRound" || state.stack.length > 0 || state.window || flagged(state, "table", "objectivesPlaced")) return state;
  const titles = new Set<string>();
  const placed: { id: string; seat: number; code: string }[] = [];
  let next = state;
  for (const id of state.setAside) {
    const card = state.cards[id];
    if (!card || !isObjective(state, id, ctx) || titles.has(card.code)) continue;
    titles.add(card.code);
    const seat = card.owner ?? state.firstPlayer;
    next = updateCard(moveCard(next, id, { zone: "play", seat }), id, { face: "A" });
    placed.push({ id, seat, code: card.code });
  }
  if (placed.length === 0) return state;
  next = { ...next, modifiers: [...next.modifiers, { instanceId: "table", sourceId: "table", stat: "objectivesPlaced", amount: 1, until: "endOfGame" }] };
  // The first placed resolves first, so it is pushed last.
  for (const entry of [...placed].reverse()) next = pushCardEffects(next, "setup", entry.id, entry.seat, false, effectsOf(ctx, entry.code).filter((effect) => effect.timing === "setup"), ctx, steps);
  return next;
}
