// Rules: rr.active-location, rr.travel, rr.explored, mec109.stage-4 (data/rules/entries.json).
//
// The second active location of The Ring Goes South stage 4 and what limits progress on a location. The table holds
// `extraActiveLocation` while a card in play says there can be 2 active locations; `mustTravel` while the players must travel if
// able. A location holds `progressAfterOthers` / `progressNeedsRingBearer` (Doors of Durin), and `progressCap` (Snowdrifts) with the
// progress it took this round in `progressPlaced`. These are flags the constant records set, so they are read from the state alone.
import { ceilingRoom } from "../eorl/ceiling.ts";
import type { EngineStep } from "../../core/intents.ts";
import { ruleCause } from "../../core/cause.ts";
import { destroyCard } from "../../core/keywords.ts";
import { hasQuestPoints, printedOf, type PrintedCard } from "../../core/printed.ts";
import { questPointsOf } from "../../quest/quest.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount, heldLeast, inPlay, updateCard } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { placeBeforeActive } from "../attachments/quest.ts";
import { sandbankFirst } from "../fellsummer/brandywine/progress.ts";
import { fangsNeverActive } from "../fellsummer/fangs/active.ts";
import { exploring } from "../island/map.ts";
import { redirectProgress } from "../quest/blizzard.ts";
import { holdPlacement, holdsProgress } from "../long-dark/hold.ts";
import { mirrorFreeSlot } from "../alep-standalone/mirror/active.ts";
import { familyTravelSecond } from "../../interpret/family-hooks.ts";

type Cards = ReadonlyMap<string, PrintedCard>;
export type Slot = "activeLocation" | "secondActiveLocation";

// The slot a location traveled to, or made active by an effect, goes in; null when both are taken (or the one is, with no second). `locationId`: the location traveled to, which a family may let take the second slot (Fisherman's Dock, 50223:A:2).
export function freeSlot(state: ScenarioState, locationId?: string): Slot | null {
  // Shared engine: The Mirror of Galadriel gives each player an active location of their own (alep-standalone/mirror/active.ts).
  if (state.mirror) return mirrorFreeSlot(state);
  if (!state.activeLocation) return "activeLocation";
  if (heldAmount(state, "table", "extraActiveLocation") > 0 && !state.secondActiveLocation) return "secondActiveLocation";
  return locationId != null && familyTravelSecond(state, locationId) ? "secondActiveLocation" : null;
}

// The players must travel to a location if able (mec109.stage-4).
export function mustTravel(state: ScenarioState): boolean {
  return heldAmount(state, "table", "mustTravel") > 0;
}

// The active locations, the first slot first.
export function activeLocations(state: ScenarioState): string[] {
  return [state.activeLocation, state.secondActiveLocation].filter((id): id is string => id != null);
}

// The location becomes an active location in the free slot. With none free the one in the last slot goes back to the staging area
// and the new one takes its place (rr.active-location): an active location is replaced, never added to, without a second slot.
export function makeActiveIn(state: ScenarioState, id: string): ScenarioState {
  // Shared engine: Sandbank cannot become the active location (310103:A:1).
  if (flagged(state, id, "brandywineNeverActive")) return state;
  // Shared engine: nothing but Girdley Island becomes active in the last stage of Fangs in the Dark (309073:B:1).
  if (fangsNeverActive(state, id)) return state;
  const slot = freeSlot(state);
  if (slot) return moveCard(state, id, { zone: slot });
  const target: Slot = state.secondActiveLocation ? "secondActiveLocation" : "activeLocation";
  const old = state[target];
  const cleared = old && old !== id ? moveCard(state, old, { zone: "staging" }) : state;
  return moveCard(cleared, id, { zone: target });
}

// The hero with the Ring-bearer trait a player controls, or null when it is facedown under the Watcher.
export function controlledRingBearer(state: ScenarioState, cards: Cards): string | null {
  for (const seat of state.seats) {
    for (const id of seat.heroes) {
      const code = state.cards[id]?.code;
      if (code && printedOf(cards, code).traits.includes("Ring-bearer")) return id;
    }
  }
  return null;
}

// How much more progress the location can take now: what it still needs (all of it when it has no quest points) less what a
// cap leaves out, and nothing while a gate holds it back (142030:A:2, 142036:A:1).
export function progressRoom(state: ScenarioState, id: string, cards: Cards): number {
  const location = state.cards[id];
  if (!location) return 0;
  // "Progress cannot be placed on Cracked Pillar while it is in the staging area" (41006:B:2, 41037:A:1).
  // Enraged Swans stops progress on every location (310104:A:1): the table holds it.
  if (flagged(state, id, "noProgressPlaced") || flagged(state, "table", "brandywineNoLocationProgress")) return 0;
  const points = questPointsOf(state, location, cards);
  let room = points == null ? Number.MAX_SAFE_INTEGER : Math.max(0, points - location.progress);
  const cap = heldAmount(state, id, "progressCap");
  if (cap > 0) room = Math.min(room, Math.max(0, cap - heldAmount(state, id, "progressPlaced")));
  // "Cannot have more than X progress" (300070:A:2): the side quest of The Battle for the Beacon keeps at most X in all (families/eorl/beacon.ts).
  room = Math.min(room, ceilingRoom(state, id));
  // A cap on all the locations in the staging area together (Deep Ravine, 19042:A:1): the progress placed on any of them this round counts against it.
  const shared = heldAmount(state, id, "progressCapShared");
  if (shared > 0) room = Math.min(room, Math.max(0, shared - heldAmount(state, "table", "progressPlacedShared")));
  // "No more than X progress may be placed on Underwater locations this phase" (905211:A:1): the table holds X plus 1 (so that a limit of 0 is held), and the progress placed on any Underwater location this phase counts against it.
  const underwater = heldAmount(state, "table", "underwaterProgressLimit");
  if (underwater > 0 && printedOf(cards, location.code).traits.includes("Underwater")) room = Math.min(room, Math.max(0, underwater - 1 - heldAmount(state, "table", "underwaterProgressPlaced")));
  if (flagged(state, id, "progressNeedsRingBearer")) {
    const bearer = controlledRingBearer(state, cards);
    if (bearer == null || state.cards[bearer]?.controller !== state.firstPlayer) return 0;
  }
  if (flagged(state, id, "progressAfterOthers") && activeLocations(state).some((other) => other !== id && hasQuestPoints(printedOf(cards, state.cards[other]?.code ?? "")))) return 0;
  return room;
}

// "When any amount of progress would be placed on a location in the staging area, reduce that amount by 1" (144048:A:1; rr.forced): one placement, however it was made, is cut by the reduction the location holds.
export function reducedProgress(state: ScenarioState, id: string, amount: number): number {
  const reduced = Math.max(0, amount - heldAmount(state, id, "progressReduced"));
  // "Reduce that amount to 1" (903501:A:2): a placement is at most the cap the location holds.
  const cap = heldLeast(state, id, "progressPlacementCap");
  return cap > 0 ? Math.min(reduced, cap) : reduced;
}

// A card that holds `loseAtDamage` damage tokens loses the game (142030:A:3: "If there are 9 damage tokens here, the players lose the
// game"). Read each time the engine settles.
export function damageLoss(state: ScenarioState, cards: Cards): ScenarioState {
  if (state.lost || state.stageCleared) return state;
  for (const card of Object.values(state.cards)) {
    const limit = heldAmount(state, card.id, "loseAtDamage");
    if (limit > 0 && card.damage >= limit) return { ...state, lost: true, lossReason: `${printedOf(cards, card.code).name} holds ${card.damage} damage`, window: null };
  }
  return state;
}

// Notes progress placed on a location this round, for a cap.
export function notePlaced(state: ScenarioState, id: string, amount: number, cards?: Cards): ScenarioState {
  if (amount <= 0) return state;
  let next = state;
  if (cards && heldAmount(next, "table", "underwaterProgressLimit") > 0 && printedOf(cards, next.cards[id]?.code ?? "").traits.includes("Underwater")) next = { ...next, modifiers: [...next.modifiers, { instanceId: "table", sourceId: id, stat: "underwaterProgressPlaced", amount, until: "endOfPhase" }] };
  if (heldAmount(next, id, "progressCapShared") > 0) next = { ...next, modifiers: [...next.modifiers, { instanceId: "table", sourceId: id, stat: "progressPlacedShared", amount, until: "endOfRound" }] };
  if (heldAmount(next, id, "progressCap") <= 0) return next;
  return { ...next, modifiers: [...next.modifiers, { instanceId: id, sourceId: id, stat: "progressPlaced", amount, until: "endOfRound" }] };
}

// `placed` of the progress goes on the active location `id` (the caller took its room into account): it is noted for a cap, and a full one is explored.
export function placeOn(state: ScenarioState, id: string, placed: number, cards: Cards, steps: EngineStep[]): ScenarioState {
  const location = state.cards[id];
  if (!location || placed <= 0) return state;
  const next = notePlaced(updateCard(state, id, { progress: location.progress + placed }), id, placed, cards);
  steps.push({ kind: "progress", targetId: id, amount: placed, cause: ruleCause("rr.step-3-4") });
  // Under Exploration a location that is full stays in play (families/island/map.ts).
  return exploreIfFull(next, id, cards, steps);
}

// A location in play whose progress already equals or exceeds its quest points is explored (rr.explored), as when the players travel to a location that took progress in the staging area.
export function exploreIfFull(state: ScenarioState, id: string, cards: Cards, steps: EngineStep[]): ScenarioState {
  const location = state.cards[id];
  if (!location || !inPlay(location.zone) || exploring(state)) return state;
  const points = questPointsOf(state, location, cards);
  return points != null && location.progress > 0 && location.progress >= points ? destroyCard(state, id, cards, steps, true) : state;
}

// Progress from questing goes on the active locations first (rr.active-location): each takes what it can, a location that is held
// back goes after the ones that are not, and a full one is explored. Returns the progress left for the quest card.
export function placeOnActive(state: ScenarioState, amount: number, cards: Cards, steps: EngineStep[]): { state: ScenarioState; remaining: number } {
  // Shared engine: Grim Foothills (08052:A:3, attachments/quest.ts) and Sandbank (310103:A:1, fellsummer/brandywine/progress.ts) take the progress before the active location.
  const before = placeBeforeActive(state, amount, cards, steps);
  let { state: next, remaining } = sandbankFirst(before.state, before.remaining, cards, steps);
  for (let guard = 0; guard < 4 && remaining > 0; guard += 1) {
    const id = activeLocations(next).find((candidate) => hasQuestPoints(printedOf(cards, next.cards[candidate]?.code ?? "")) && progressRoom(next, candidate, cards) > 0);
    const location = id ? next.cards[id] : undefined;
    if (!id || !location) break;
    const wanted = Math.min(remaining, progressRoom(next, id, cards));
    // All of the quest phase's progress waits for the location's Forced effect, the quest's share too: a failed test places none anywhere (Twisting Passage, 04092:A:1, families/long-dark/hold.ts).
    if (holdsProgress(next, id)) return { state: holdPlacement(next, id, remaining), remaining: 0 };
    // A Blinding Blizzard takes the progress a Snow location would (901307:A:2): the location's whole share is spent, so the quest gets no more of the tokens.
    const redirected = redirectProgress(next, id, wanted, cards, steps);
    const placed = redirected.remaining;
    const diverted = wanted - placed;
    remaining -= diverted;
    next = placeOn(redirected.state, id, placed, cards, steps);
    remaining -= placed;
    if (diverted > 0) break;
  }
  return { state: next, remaining };
}
