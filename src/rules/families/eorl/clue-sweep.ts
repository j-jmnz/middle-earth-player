// Rules: rr.objective-cards, rr.attachment-cards, rr.first-player, rr.reveal (data/rules/entries.json); ledger lines 301018:B:1, 301019:B:1, 301019:B:2, 301020:B:1, 301020:B:2, 301021:B:1, 301022:B:1, 301022:B:2, 301023:B:1, 301023:B:2, 301024:B:1, 301025:B:1.
// The settle sweep of the Clue objectives (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Mechanics): a card that flipped to its Clue side resolves the When Revealed of that side once nothing is resolving, and a Clue that lies in the staging area ("If unattached, attach to
// the hero with the fewest Clue objectives attached") is attached to such a hero of any player, the first player choosing among those tied; with no hero it waits. The Clue is claimed by the hero's controller, as a claimed objective is (families/objectives).
import type { Instruction } from "../../../catalog/boundary.ts";
import { ruleCause } from "../../core/cause.ts";
import { gameReads } from "../../core/game-reads.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, updateCard } from "../../core/state.ts";
import { attachTo, moveCard } from "../../core/zones.ts";
import { pushCardEffects, pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { effectsOf } from "../../windows/listen.ts";
import { recordsOfFace } from "../dreamchaser/faces.ts";
import { CLUE_CODES, clueHeroes, fewestClues, isClue } from "./clues.ts";

/** The first player chooses among the heroes tied for the fewest Clues (the pick filter `fewestClues`), then the Clue is claimed onto it (ClaimObjective keeps side B). */
const CHOOSE_HOST: Instruction[] = [{ verb: "Pick", pick: { type: "hero", control: "any", fewestClues: true } }, { verb: "ClaimObjective" }];

/** The Clue `id` is attached to the hero: it lies in the hero's controller's area under that player's control, claimed, showing its side B. */
export function attachClue(state: ScenarioState, id: string, heroId: string): ScenarioState {
  const hero = state.cards[heroId];
  if (!state.cards[id] || !hero || hero.zone !== "heroes" || hero.controller == null) return state;
  const attached = attachTo(moveCard(state, id, { zone: "attached" }), id, heroId);
  return updateCard(attached, id, { face: "B", controller: hero.controller, claimed: true });
}

/** A Clue that lies in the encounter discard pile or deck shows its side A again, a card of no one's (a card effect that discards a Clue, the `Discard` verb, sends it there still face B): it is no Clue there, and a reshuffle returns it as its Suspicious side. */
function turnedUp(state: ScenarioState): ScenarioState {
  const stale = Object.values(state.cards).filter((card) => card.face === "B" && CLUE_CODES.has(card.code) && (card.zone === "encounterDiscard" || card.zone === "encounterDeck"));
  return stale.reduce((next, card) => updateCard(next, card.id, { face: "up", claimed: undefined, controller: null }), state);
}

/** The settle hook: with nothing resolving, the first flipped Clue resolves its When Revealed, then the first loose Clue is attached. A game whose records hold no `claimsClues` stops at the first check. */
export function clueSweep(from: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (!gameReads(from, ctx, '"claimsClues"') || !flagged(from, "table", "claimsClues")) return from;
  if (from.stack.length > 0 || from.lost || from.failure || from.stageCleared || from.seats[from.firstPlayer]?.eliminated) return from;
  const state = turnedUp(from);
  const loose = Object.values(state.cards).filter((card) => card.zone === "staging" && isClue(state, card.id) && flagged(state, card.id, "attachesClue"));
  if (loose.length === 0) return state;
  const fresh = loose.find((card) => flagged(state, card.id, "clueRevealed"));
  if (fresh) {
    const cleared = { ...state, modifiers: state.modifiers.filter((modifier) => !(modifier.stat === "clueRevealed" && modifier.instanceId === fresh.id)) };
    const revealed = recordsOfFace(fresh, effectsOf(ctx, fresh.code)).filter((effect) => effect.timing === "whenRevealed");
    // A side B with no When Revealed (Ossian, The Armoury, Great Mead Hall) has nothing to resolve: the Clue is attached in the same sweep.
    return revealed.length > 0 ? pushCardEffects(cleared, "whenRevealed", fresh.id, state.firstPlayer, false, revealed, ctx, steps) : clueSweep(cleared, ctx, steps);
  }
  const clue = loose[0];
  const heroes = clue ? fewestClues(state) : [];
  if (!clue || clueHeroes(state).length === 0) return state;
  const unclaimed = clue.claimed === true || clue.controller != null ? updateCard(state, clue.id, { claimed: undefined, controller: null }) : state;
  const only = heroes[0];
  // Each loose Clue is attached in the same sweep, the next one (if any) after this one.
  if (heroes.length === 1 && only != null) return clueSweep(attachClue(unclaimed, clue.id, only), ctx, steps);
  return pushEffectFrame(unclaimed, { frame: "ResolveEffect", sourceId: clue.id, actor: state.firstPlayer, peril: false, effectId: `${clue.code}:attach`, instructions: CHOOSE_HOST, picked: [], cancel: null, blockCancel: null, cause: ruleCause("rr.objective-cards") }, steps);
}
