// Rules: mec109.archery, mec109.multiple-staging-areas, hon.archery, dcce.archery (data/rules/entries.json).
// The archery keyword: what each card in play counts, the total, the characters its damage may go to and the player's assignment of it.
import { ruleCause } from "../core/cause.ts";
import { archeryAssigned } from "../families/alep-standalone/mirror/events.ts";
import type { EngineStep } from "../core/intents.ts";
import { heldAmountByClass } from "../core/holder-classes.ts";
import { hasTrait } from "../interpret/conditions.ts";
import { assignableDamage } from "../core/damage.ts";
import { placeDamage } from "../core/keywords.ts";
import { isAllyLike, printedOf, type PrintedCard } from "../core/printed.ts";
import type { CardInstance, ScenarioState } from "../core/state.ts";
import { flagged, heldAmount, livingSeats } from "../core/state.ts";
import { inPlay } from "../core/zones.ts";
import type { ReduceContext } from "../interpret/interpret.ts";
import { archeryBattlegrounds } from "../families/nightmare/heirs.ts";
import { stagedCommitted } from "../families/pelargir/committed.ts";
import { archeryCardsOf, archeryRecipient } from "../families/breaking/areas.ts";
import { characters } from "./combat.ts";

type Cards = ReadonlyMap<string, PrintedCard>;

// The archery one card in play counts: `keyword` is its printed value and what effects added to it ("gains archery 4", dcce.archery; the effects of several
// cards are cumulative), `own` what it gives itself (Archery X with X "the number of players at this stage", 142070:A:1; "+2 archery in the staging area",
// 142078:A:1), which can be negative. The total below and the card preview's keyword chips both read it, so they say the same number.
export function cardArchery(state: ScenarioState, cards: Cards, instance: CardInstance): { keyword: number; own: number } {
  const printed = printedOf(cards, instance.code);
  // An enemy that loses all keywords (The Great Bridge, 142050:A:2) loses the archery an attachment gave it (Fiery Whip, 906506:A:1) too.
  if (state.modifiers.length > 0 && flagged(state, instance.id, "losesKeywords")) return { keyword: 0, own: heldAmount(state, instance.id, "archeryBonus") };
  const keyword = (printed.keywords.archery ?? 0) + heldAmountByClass(state, instance, printed, "archery", (trait) => hasTrait(state, instance.id, trait, { effects: [], cards }));
  if (state.modifiers.length === 0) return { keyword, own: 0 };
  // One player at each separate stage, the players in the game before that.
  const players = flagged(state, instance.id, "archeryPlayers") ? (state.separate ? 1 : livingSeats(state).length) : 0;
  return { keyword, own: heldAmount(state, instance.id, "archeryBonus") + players };
}

// The archery total. Once stages are separate it is calculated at each stage (mec109.multiple-staging-areas): `seat`'s staging area, its engaged
// enemies and its stage.
export function archeryTotal(state: ScenarioState, cards: Cards, seat?: number): number {
  const stage = archeryCardsOf(state, seat);
  let total = 0;
  for (const instance of Object.values(state.cards)) {
    if (!inPlay(instance.zone) || (stage && !stage.has(instance.id))) continue;
    const { keyword, own } = cardArchery(state, cards, instance);
    if (keyword > 0) total += keyword;
    total += own;
  }
  // Archery a seat's stage gains until the end of the round (142082:A:1).
  for (const index of livingSeats(state)) if (seat == null || index === seat) total += heldAmount(state, `seat:${index}`, "archeryBonus");
  // A card that reduces the total ("reduce the archery total by 4", 12137:A:3) leaves it at 0 at the least.
  return Math.max(0, total);
}

type Assigned = readonly { cardId: string; amount: number }[];

const assignedSoFar = (state: ScenarioState): Assigned => (state.window?.kind === "archery" ? (state.window.assigned ?? []) : []);

// What archery may still put on this card: its hit points left, less what this archery has already assigned to it and not yet placed.
export function archeryRoom(state: ScenarioState, cards: Cards, id: string): number {
  return assignedSoFar(state).reduce((room, assignment) => (assignment.cardId === id ? room - assignment.amount : room), assignableDamage(state, id, cards));
}

// The characters archery damage may go to; once stages are separate, only the characters of the seat at that stage.
export function archeryRecipients(state: ScenarioState, cards: Cards, seat?: number): string[] {
  return pool(state, cards, seat).listed;
}

// `able`: every character, and Battleground location, that can take archery damage. `listed`: the ones the next assignment may name.
function pool(state: ScenarioState, cards: Cards, seat: number | undefined): { able: string[]; listed: string[]; ships: boolean } {
  const ids: string[] = [];
  for (let index = 0; index < state.seatCount; index += 1) {
    const owner = state.seats[index];
    if (!owner || owner.eliminated || !archeryRecipient(state, seat, index)) continue;
    ids.push(...characters(state, index, cards));
  }
  // An ally objective committed from the staging area is a character in play too (05052:A:1, families/pelargir/committed.ts).
  ids.push(...stagedCommitted(state, seat));
  // A character with no room left, or one that cannot take the damage, takes none (ruling 3.088): the "if able" rules below read the ones that can.
  const able = ids.filter((id) => archeryRoom(state, cards, id) > 0);
  // The Battleground locations take archery damage too while a card says so (Southron Mounted Archer, 902102:A:2, families/nightmare/heirs.ts).
  const battlegrounds = archeryBattlegrounds(state, cards);
  // "Archery damage must be assigned to allies, if able" (143058:A:2).
  const toAllies = state.modifiers.length > 0 && flagged(state, "table", "archeryToAllies");
  const allies = toAllies ? able.filter((id) => isAllyLike(printedOf(cards, state.cards[id]?.code ?? ""))) : [];
  const every = [...able, ...battlegrounds];
  if (allies.length > 0) return { able: every, listed: [...allies, ...battlegrounds], ships: false };
  // "Damage from the archery keyword must be applied to Ship objectives" (905306:A:1) says no "if able": while a Ship objective is in play only Ships take it, and what they cannot take is lost.
  const toShips = state.modifiers.length > 0 && flagged(state, "table", "archeryToShips");
  const isShip = (id: string) => printedOf(cards, state.cards[id]?.code ?? "").ship === "objective";
  if (toShips && ids.some(isShip)) {
    const ships = [...able.filter(isShip), ...battlegrounds];
    return { able: ships, listed: ships, ships: true };
  }
  return { able: every, listed: every, ships: false };
}

// The damage one archery assignment names (`due`): the archery total, less what no listed recipient has a hit point for (rulings 3.088, 3.326). Of the rest, `later`
// goes on to the characters an "if able" rule leaves for a next assignment and `lost` is more than any of them can take. `ships`: only Ship objectives may take it.
export function archeryShares(state: ScenarioState, cards: Cards, total: number, seat?: number): { due: number; later: number; lost: number; ships: boolean } {
  const { able, listed, ships } = pool(state, cards, seat);
  const fits = (ids: readonly string[]) => Math.min(total, ids.reduce((sum, id) => sum + archeryRoom(state, cards, id), 0));
  const due = fits(listed);
  const all = fits(able);
  return { due, later: all - due, lost: total - all, ships };
}

// Archery damage is applied simultaneously (ruling 3.088): nothing is placed until the whole total is divided, so no Response and no cancel acts between two parts of it. While a
// character an "if able" rule left out has room (the heroes, once the allies are full: 143058:A:2, 06043:B:1), the window keeps this part as assigned and asks for the rest; else all of it is placed, in the order the
// player gave, and the rest is lost.
export function assignArchery(
  state: ScenarioState,
  assignments: Assigned,
  ctx: ReduceContext,
  steps: EngineStep[],
): ScenarioState {
  const window = state.window?.kind === "archery" ? state.window : undefined;
  const seat = window?.seat;
  const given = assignments.filter((assignment) => assignment.amount > 0);
  const assigned = [...(window?.assigned ?? []), ...given];
  const left = (window?.total ?? 0) - given.reduce((sum, assignment) => sum + assignment.amount, 0);
  if (left > 0) {
    const open = { ...state, window: { kind: "archery" as const, total: left, assigned, ...(seat != null ? { seat } : {}) } };
    if (archeryRecipients(open, ctx.cards, seat).length > 0) return open;
  }
  let next = state;
  // Shared engine: The Mirror of Galadriel's Commander hears the archery damage each player assigned to their characters (alep-standalone/mirror/events.ts).
  const bySeat = new Map<number, number>();
  for (const assignment of assigned) {
    const controller = next.cards[assignment.cardId]?.controller;
    next = placeDamage(next, assignment.cardId, assignment.amount, ctx.cards, steps, "framework", ruleCause("mec109.archery"));
    if (state.mirror && controller != null) bySeat.set(controller, (bySeat.get(controller) ?? 0) + assignment.amount);
  }
  if (state.mirror) next = archeryAssigned(next, bySeat);
  return { ...next, window: null };
}
