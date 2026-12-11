// Rules: rr.encounter-deck, rr.search (data/rules/entries.json); ledger lines 302051:A:2, 302051:A:3.
//
// The top-5 shuffle of Guided by Fate (docs/brief.md, Fire on the Eastemnet player card readings), in a module that reads no other family: sidequests/encounter.ts (the shuffle of a set-aside card) and eorl/fote.ts both read it.
import { shuffleIds } from "../../core/seed.ts";
import { modifierActive, type ScenarioState } from "../../core/state.ts";
import { moveToEncounterDeckDown } from "../../core/zones.ts";

/** The card goes into the encounter deck and is shuffled with the top `top` cards, which stay on top (the whole deck when it holds fewer). */
export function shuffleIntoTop(state: ScenarioState, id: string, top: number): ScenarioState {
  const put = moveToEncounterDeckDown(state, id);
  if (!put.moved) return put.state;
  const others = put.state.encounterDeck.filter((other) => other !== id);
  const shuffled = shuffleIds([id, ...others.slice(0, top)], put.state.seed, put.state.seedCursor);
  return { ...put.state, encounterDeck: [...shuffled.ids, ...others.slice(top)], seedCursor: shuffled.cursor };
}

/** How many top cards of the encounter deck a set-aside card is shuffled into for `seat`: the most a card the seat controls gives with `shufflesIntoTop` ("When you would shuffle a set-aside card with the encounter keyword into the encounter deck", 302051:A:2), or 0 when no card does. */
export function shufflesIntoTopFor(state: ScenarioState, seat: number): number {
  let top = 0;
  for (const modifier of state.modifiers) {
    if (modifier.stat !== "shufflesIntoTop" || modifier.amount <= 0 || !modifierActive(state, modifier)) continue;
    if (state.cards[modifier.instanceId]?.controller === seat) top = Math.max(top, modifier.amount);
  }
  return top;
}

