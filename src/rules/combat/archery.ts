// Rules: mec109.archery, mec109.multiple-staging-areas, hon.archery, dcce.archery (data/rules/entries.json).
// The archery keyword: what each card in play counts, the total, the characters its damage may go to and the player's assignment of it.
import { ruleCause } from "../core/cause.ts";
import { archeryAssigned } from "../families/alep-standalone/mirror/events.ts";
import type { EngineStep } from "../core/intents.ts";
import { heldAmountByClass } from "../core/holder-classes.ts";
import { hasTrait } from "../interpret/conditions.ts";
import { modifiedStat, placeDamage } from "../core/keywords.ts";
import { isAllyLike, printedOf, type PrintedCard } from "../core/printed.ts";
import type { CardInstance, ScenarioState } from "../core/state.ts";
import { flagged, heldAmount, livingSeats } from "../core/state.ts";
import { inPlay } from "../core/zones.ts";
import type { ReduceContext } from "../interpret/interpret.ts";
import { archeryBattlegrounds, archeryFocused } from "../families/nightmare/heirs.ts";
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

// The characters archery damage may go to; once stages are separate, only the characters of the seat at that stage.
export function archeryRecipients(state: ScenarioState, cards: Cards, seat?: number): string[] {
  const ids: string[] = [];
  for (let index = 0; index < state.seatCount; index += 1) {
    const owner = state.seats[index];
    if (!owner || owner.eliminated || !archeryRecipient(state, seat, index)) continue;
    ids.push(...characters(state, index, cards));
  }
  // An ally objective committed from the staging area is a character in play too (05052:A:1, families/pelargir/committed.ts).
  ids.push(...stagedCommitted(state, seat));
  // The Battleground locations take archery damage too while a card says so (Southron Mounted Archer, 902102:A:2, families/nightmare/heirs.ts).
  const battlegrounds = archeryBattlegrounds(state, cards);
  // "Archery damage must be assigned to allies, if able" (143058:A:2).
  const toAllies = state.modifiers.length > 0 && flagged(state, "table", "archeryToAllies");
  const allies = toAllies ? ids.filter((id) => isAllyLike(printedOf(cards, state.cards[id]?.code ?? ""))) : [];
  if (allies.length > 0) return [...allies, ...battlegrounds];
  // "Damage from the archery keyword must be applied to Ship objectives" (905306:A:1): to a Ship objective when one can take it, to any character otherwise.
  const toShips = state.modifiers.length > 0 && flagged(state, "table", "archeryToShips");
  const ships = toShips ? ids.filter((id) => printedOf(cards, state.cards[id]?.code ?? "").ship === "objective") : [];
  if (ships.length > 0) return [...ships, ...battlegrounds];
  return [...ids, ...battlegrounds];
}

// An assignment is dealt as one amount on its character (mec109.archery, hon.archery), in the order the player gave. The points not yet dealt are the player's to assign again, so the window opens again with them,
// when a later assignment's character has left play or may no longer take archery damage (an ally destroyed by an earlier one, with `archeryToAllies` holding: 06043:B:1), and when an ally that must take
// the damage first (`archeryToAllies`) would be destroyed with points over: those go to the next character that can take them.
export function assignArchery(
  state: ScenarioState,
  assignments: readonly { cardId: string; amount: number }[],
  ctx: ReduceContext,
  steps: EngineStep[],
): ScenarioState {
  const seat = state.window?.kind === "archery" ? state.window.seat : undefined;
  const total = assignments.reduce((sum, assignment) => sum + Math.max(0, assignment.amount), 0);
  const allies = state.modifiers.length > 0 && flagged(state, "table", "archeryToAllies");
  let next = state;
  let dealt = 0;
  let stopped = false;
  // Shared engine: The Mirror of Galadriel's Commander hears the archery damage each player assigned to their characters (alep-standalone/mirror/events.ts).
  const bySeat = new Map<number, number>();
  for (const assignment of assignments) {
    if (assignment.amount <= 0) continue;
    if (stopped || (dealt > 0 && !canTakeArchery(next, ctx.cards, assignment.cardId, seat))) {
      stopped = true;
      continue;
    }
    const instance = next.cards[assignment.cardId];
    const room = instance ? modifiedStat(next, instance, "hitPoints", ctx.cards) - instance.damage : assignment.amount;
    // `archeryFocus` (Ithilien Overlook, 902005:A:2): the character takes the damage until it is destroyed, the points over are assigned again.
    const amount = (allies || archeryFocused(state)) && room > 0 ? Math.min(assignment.amount, room) : assignment.amount;
    next = placeDamage(next, assignment.cardId, amount, ctx.cards, steps, "framework", ruleCause("mec109.archery"));
    dealt += amount;
    if (state.mirror && instance?.controller != null) bySeat.set(instance.controller, (bySeat.get(instance.controller) ?? 0) + amount);
    if (amount < assignment.amount) stopped = true;
  }
  const left = total - dealt;
  if (state.mirror) next = archeryAssigned(next, bySeat);
  if (left > 0 && archeryRecipients(next, ctx.cards, seat).length > 0) return { ...next, window: { kind: "archery", total: left, ...(seat != null ? { seat } : {}) } };
  return { ...next, window: null };
}

// Whether archery damage may go on this character now (a seat's own archery window, or the one window of all seats): it is a recipient and its damage is short of its hit points (a lethal wound a Response may still cancel leaves it in play).
function canTakeArchery(state: ScenarioState, cards: Cards, id: string, seat: number | undefined): boolean {
  const instance = state.cards[id];
  if (!instance || !archeryRecipients(state, cards, seat).includes(id)) return false;
  // A Battleground location has no hit points: it takes archery damage while the flag holds (families/nightmare/heirs.ts).
  if (printedOf(cards, instance.code).type === "location") return true;
  return instance.damage < modifiedStat(state, instance, "hitPoints", cards);
}
