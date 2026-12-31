// Rules: rr.action, rr.initiating-abilities-playing-cards, rr.resource-match (data/rules/entries.json).
import { textBlank } from "../families/attachments/hold.ts";
import type { Effect } from "../../catalog/boundary.ts";

import type { ReduceContext } from "../interpret/interpret.ts";
import { effectsOf } from "../windows/listen.ts";
import type { Sphere } from "../core/printed.ts";
import type { ScenarioState } from "../core/state.ts";
import { mirrorIcons, mirrorPlayable, mirrorTopFaceUp } from "../families/alep-standalone/mirror/deck-top.ts";

// A hero whose constant record is PlayFromDeckTop (Gandalf, 142002): once per phase its controller may play the top card of
// their deck as if it were in their hand, and the hero counts as having these resource icons while it pays for that card.
export type DeckPlay = { heroId: string; effect: Effect; icons: readonly Sphere[] };

function record(ctx: ReduceContext, code: string): { effect: Effect; icons: readonly Sphere[] } | undefined {
  for (const effect of effectsOf(ctx, code)) {
    if (effect.timing !== "constant") continue;
    for (const instruction of effect.instructions) if (instruction.verb === "PlayFromDeckTop") return { effect, icons: instruction.icons };
  }
  return undefined;
}

// Whether the seat plays with the top card of its deck faceup: one of its heroes in play carries PlayFromDeckTop ("Play with
// the top card of your deck faceup", 142002:A:1), whether or not the card can be played now.
export function deckTopFaceUp(state: ScenarioState, seat: number, ctx: ReduceContext): boolean {
  // Shared engine: Gandalf's Villain side turns every deck's top card faceup (alep-standalone/mirror/deck-top.ts), guarded by state.mirror.
  return deckPlayHeroes(state, seat, ctx).length > 0 || (state.mirror != null && mirrorTopFaceUp(state, seat));
}

// The seat's heroes in play that carry PlayFromDeckTop, spent this phase or not.
function deckPlayHeroes(state: ScenarioState, seat: number, ctx: ReduceContext): DeckPlay[] {
  return (state.seats[seat]?.heroes ?? []).flatMap((heroId) => {
    const hero = state.cards[heroId];
    // A blank hero plays nothing from its deck and lends no icon (rr.blank).
    const found = hero && !textBlank(state, heroId, ctx.cards) ? record(ctx, hero.code) : undefined;
    return found ? [{ heroId, effect: found.effect, icons: found.icons }] : [];
  });
}

// The hero that lets the seat play its top card now: in play, with the permission unspent this phase.
export function deckPlayHero(state: ScenarioState, seat: number, ctx: ReduceContext): DeckPlay | undefined {
  return deckPlayHeroes(state, seat, ctx).find(
    (play) => !state.uses.some((use) => use.effectId === play.effect.id && use.sourceId === play.heroId && use.round === state.round && use.phase === state.phase),
  );
}

// The icons the hero is considered to have while it pays for this card: all of them when the card is the top of the deck of
// the hero's controller and the hero carries the permission, none otherwise.
export function deckPlayIcons(state: ScenarioState, heroId: string, cardId: string, ctx: ReduceContext): readonly Sphere[] {
  const hero = state.cards[heroId];
  const card = state.cards[cardId];
  if (!hero || !card || card.zone !== "deck" || hero.controller == null || state.seats[hero.controller]?.deck[0] !== cardId) return [];
  return record(ctx, hero.code)?.icons ?? (state.mirror != null ? mirrorIcons(state, heroId, cardId) : []);
}

export function markDeckPlay(state: ScenarioState, deckPlay: DeckPlay): ScenarioState {
  return { ...state, uses: [...state.uses, { effectId: deckPlay.effect.id, sourceId: deckPlay.heroId, round: state.round, phase: state.phase }] };
}

// Whether the card is the one the seat may play from the top of its deck now.
export function playableFromDeck(state: ScenarioState, cardId: string, seat: number, ctx: ReduceContext): boolean {
  return state.seats[seat]?.deck[0] === cardId && (deckPlayHero(state, seat, ctx) !== undefined || (state.mirror != null && mirrorPlayable(state, cardId, seat)));
}
