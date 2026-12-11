// Rules: alep.faq-player-objectives, alep.faq-309050, rr.immune, mec109.immune-to-player-card-effects, rr.attachment-cards (data/rules/entries.json); ledger lines 310084:B:1 to 310084:B:5, 309050:B:1.
// The marker verb "IgnoreTextOfOthers" (310084:constant:1) has no runner: the readers below are its meaning. Two readers the core asks and that stay dormant (no modifier of the family, no work) in a game without them:
// - Masters of the Forest: a seat that opted in to it, and the cards that seat controls, ignore "immune to player card effects" and the three attachment bars on a non-unique enemy or location (`mastersIgnores`).
// - Tower of Orthanc: the card whose Doomed the Response shielded cannot affect another seat, nor a card another seat controls, until its ability has resolved (`shieldedFrom`, `shieldedSeat`).
import type { PrintedCard } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay } from "../../core/state.ts";

export const MASTERS_OF_THE_FOREST = "310084";
export const TOWER_OF_ORTHANC = "309050";

type Held = { readonly masters: ReadonlySet<number>; readonly shields: ReadonlyMap<string, number> };
const NONE: Held = { masters: new Set(), shields: new Map() };
const HELD = new WeakMap<ScenarioState, Held>();

// What the state holds for the family: the seats opted in to a Masters of the Forest in play, and the shield (the seat that made it) of each card. A state is never changed after the reducer returns it, so one read serves every question about it.
function held(state: ScenarioState): Held {
  const known = HELD.get(state);
  if (known) return known;
  let found = NONE;
  for (const modifier of state.modifiers) {
    if (modifier.stat === "towerShield") {
      const shields = new Map(found.shields);
      shields.set(modifier.instanceId, modifier.amount - 1);
      found = { ...found, shields };
    } else if (modifier.stat === "optedIn" && state.cards[modifier.instanceId]?.code === MASTERS_OF_THE_FOREST && inPlay(state.cards[modifier.instanceId]?.zone ?? "discard")) {
      found = { ...found, masters: new Set([...found.masters, modifier.amount - 1]) };
    }
  }
  HELD.set(state, found);
  return found;
}

/** `by` names who acts: a card id (the seat whose effect it is: the controller of the card, else its owner; none for an encounter card) or a seat. */
export type By = string | number | null | undefined;

export function effectSeat(state: ScenarioState, by: By): number | null {
  if (typeof by === "number") return by;
  const source = by ? state.cards[by] : undefined;
  return source ? (source.controller ?? source.owner ?? null) : null;
}

/** Whether a seat that opted in to Masters of the Forest, or a card it controls (`seat`), ignores the immunity and attachment text of this card: a non-unique enemy or location. */
export function mastersIgnores(state: ScenarioState, printed: PrintedCard, seat: number | null | undefined): boolean {
  if (seat == null || state.modifiers.length === 0) return false;
  const { masters } = held(state);
  return masters.has(seat) && !printed.isUnique && (printed.type === "enemy" || printed.type === "location");
}

/** Whether the effect of `sourceId` cannot affect the card `id`: the source holds a Tower of Orthanc shield and another seat than the one that made it controls the card. */
export function shieldedFrom(state: ScenarioState, id: string, by: By): boolean {
  if (typeof by !== "string" || state.modifiers.length === 0) return false;
  const maker = held(state).shields.get(by);
  const controller = state.cards[id]?.controller;
  return maker != null && controller != null && controller !== maker;
}

/** Whether the effect of `sourceId` cannot affect this seat (a player): the source holds a shield made by another seat. */
export function shieldedSeat(state: ScenarioState, seat: number, sourceId: string | null | undefined): boolean {
  if (!sourceId || state.modifiers.length === 0) return false;
  const maker = held(state).shields.get(sourceId);
  return maker != null && maker !== seat;
}
