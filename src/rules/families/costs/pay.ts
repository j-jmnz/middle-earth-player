// Rules: rr.resource-match, rr.resources, rr.cost, rr.step-1-2 (data/rules/entries.json).
//
// Who may pay for a card, and with which icons: icons a card holds as a flag ("Amarthiúl gains the Tactics resource icon"),
// icons a hero has only while it pays for some cards (PaysAsIcons, PaidByIcons), pools that may not pay for some cards
// (CannotPayFor), and allies whose own pool pays for some cards (PaysFor on an ally: "Radagast collects 1 resource each
// resource phase. These resources can be used to pay for Creature cards played from your hand"). Resources spent this round
// are noted for "each hero that did not spend any resources this round".
import { unblanked } from "../attachments/hold.ts";
import type { Effect, Instruction, PickSpec, InstructionOf } from "../../../catalog/boundary.ts";

import type { Cause } from "../../core/cause.ts";
import { grantedIcons, holds } from "../../interpret/conditions.ts";
import { noteGain } from "../eorl/havens/gains.ts";
import { gameReads } from "../../core/game-reads.ts";
import type { EngineStep, Payment } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { effectsOf } from "../../windows/listen.ts";
import { matchesPick } from "../../interpret/pick.ts";
import type { Sphere } from "../../core/printed.ts";
import type { GameEvent, ScenarioState } from "../../core/state.ts";
import { heldAmount, inPlay, updateCard } from "../../core/state.ts";
import { queueEvent } from "../../windows/queue.ts";
import { openPool } from "../misc/guards.ts";
import { allyOneHero } from "../eorl/single-pool.ts";
import { resourcesLocked } from "../pelargir/spending.ts";

const ICON_FLAGS = [
  ["leadershipIcon", "leadership"],
  ["loreIcon", "lore"],
  ["tacticsIcon", "tactics"],
  ["spiritIcon", "spirit"],
] as const;

// The resource icons a card holds as a flag now (a constant, or a lasting effect until the end of the phase).
export function flagIcons(state: ScenarioState, id: string): Sphere[] {
  return ICON_FLAGS.filter(([flag]) => heldAmount(state, id, flag) > 0).map(([, sphere]) => sphere);
}

// The spheres a card belongs to: its printed one and every resource icon it gained, from an attachment or a flag, less the Lore, Leadership, Spirit and
// Tactics icons a hero lost (iconLost). A character with a gained icon belongs to that sphere as well, for the filters that read a sphere as for paying
// (docs/brief.md, Three layers; Song of Wisdom, Narya). A payment allowance (`paysAsLeadership`) is no icon and adds none.
export function spheresOf(state: ScenarioState, id: string, printed: Sphere | null, ctx: ReduceContext): Sphere[] {
  const gained = state.cards[id] && inPlay(state.cards[id].zone) ? [...grantedIcons(state, id, ctx), ...flagIcons(state, id)] : [];
  return (printed == null ? gained : [shownSphere(state, id, printed, ctx), ...gained]).filter((sphere) => !iconLost(state, id, sphere));
}

// The sphere a card prints on the side it shows: a double-sided hero's `PrintedSphere` replaces its printed one while its record holds ("Osbera has the printed sphere of the side she is currently on", alep.faq-305145).
export function shownSphere(state: ScenarioState, id: string, printed: Sphere, ctx: ReduceContext): Sphere {
  return ownRules(state, id, "PrintedSphere", ctx)[0]?.sphere ?? printed;
}

const LOSABLE: ReadonlySet<Sphere> = new Set(["leadership", "lore", "spirit", "tactics"]);

// Whether a hero lost the icon of this sphere: with `losesIcons` it has none of its Lore, Leadership, Spirit and Tactics icons, printed or gained (Haunted Valley, 50321:A:1); a neutral, Fellowship or Baggins icon stays.
export function iconLost(state: ScenarioState, heroId: string, sphere: Sphere | null): boolean {
  return sphere != null && LOSABLE.has(sphere) && state.cards[heroId]?.zone === "heroes" && heldAmount(state, heroId, "losesIcons") > 0;
}

// Whether the card being paid for matches a filter, from its player's side (its zone is not read).
function fits(state: ScenarioState, cardId: string, pick: PickSpec, seat: number, ctx: ReduceContext): boolean {
  return matchesPick(state, cardId, pick, { seat, sourceId: null, counting: true }, ctx);
}

type Rule<V extends Instruction["verb"]> = InstructionOf<V>;

// The constant instructions of one verb on one card in play whose conditions hold.
function ownRules<V extends Instruction["verb"]>(state: ScenarioState, cardId: string, verb: V, ctx: ReduceContext): Rule<V>[] {
  const card = state.cards[cardId];
  return card && inPlay(card.zone) ? cardRules(state, cardId, verb, ctx) : [];
}

// A record the play of its card reads: a constant, or the Response to the card's own `paying` that a printed "Response: When you play ~ from your hand, ..." is (Grey Companion, 306190:A:2).
function ruleRecord(effect: Effect): boolean {
  return effect.timing === "constant" || (effect.timing === "response" && effect.trigger === "paying");
}

// The constant instructions of one verb on a card (in play, or in hand about its own play) whose conditions hold for its
// player.
export function cardRules<V extends Instruction["verb"]>(state: ScenarioState, cardId: string, verb: V, ctx: ReduceContext): Rule<V>[] {
  const card = state.cards[cardId];
  if (!card || !effectsOf(ctx, card.code).some((effect) => ruleRecord(effect) && effect.instructions.some((instruction) => instruction.verb === verb))) return [];
  const seat = card.controller ?? state.activeSeat;
  const scope = { actor: seat, sourceId: cardId, returned: 0 };
  const found: Rule<V>[] = [];
  // A card in play whose text box is blank has none of these rules (rr.blank): a blank hero counts no icon of its own text. Its printed sphere is not in the text box (alep.faq-305145).
  const records = verb === "PrintedSphere" ? effectsOf(ctx, card.code) : unblanked(state, cardId, effectsOf(ctx, card.code), ctx.cards);
  for (const effect of records) {
    if (!ruleRecord(effect) || (effect.condition && !holds(state, effect.condition, scope, ctx))) continue;
    for (const instruction of effect.instructions) {
      if (instruction.verb !== verb || ("when" in instruction && instruction.when && !holds(state, instruction.when, scope, ctx))) continue;
      found.push(instruction as Rule<V>);
    }
  }
  return found;
}

// The icons a hero has while it pays for this card: its own PaysAsIcons for cards like it, and the card's PaidByIcons for
// heroes like it.
export function payingIcons(state: ScenarioState, heroId: string, cardId: string, ctx: ReduceContext): Sphere[] {
  const hero = state.cards[heroId];
  if (!hero || hero.controller == null) return [];
  const seat = hero.controller;
  const icons: Sphere[] = playingIcons(state, heroId, cardId, ctx);
  for (const rule of cardRules(state, cardId, "PaidByIcons", ctx)) {
    if (matchesPick(state, heroId, rule.heroes, { seat, sourceId: cardId, counting: true }, ctx)) icons.push(...rule.icons);
  }
  return icons;
}

// The printed icons a hero is considered to have while its controller plays this card, by its own PaysAsIcons ("While playing an Item attachment,
// Bard son of Brand is considered to have the printed Leadership, Lore, and Tactics icons", 18002:A:1), for its payment and for an "Attach to a
// <sphere> character" line (player/attach.ts, playIcons), which leave out a lost icon (iconLost).
export function playingIcons(state: ScenarioState, heroId: string, cardId: string, ctx: ReduceContext): Sphere[] {
  const hero = state.cards[heroId];
  if (!hero || hero.controller == null) return [];
  const seat = hero.controller;
  return ownRules(state, heroId, "PaysAsIcons", ctx)
    .filter((rule) => fits(state, cardId, rule.pick, seat, ctx))
    .flatMap((rule) => rule.icons);
}

// How many different pools must pay for the card (PayDistinctHeroes: "from 3 different heroes' pools", "from a single hero's
// resource pool"): the floor of its cost (player/attach.ts, playCost), the pools an effect's play takes, and the table's first guess at a payment.
export function distinctRule(state: ScenarioState, cardId: string, ctx: ReduceContext): { min?: number; max?: number } | undefined {
  const rule = cardRules(state, cardId, "PayDistinctHeroes", ctx)[0];
  if (!rule && allyOneHero(state, cardId, ctx)) return { max: 1 };
  return rule ? { ...(rule.min != null ? { min: rule.min } : {}), ...(rule.max != null ? { max: rule.max } : {}) } : undefined;
}

// The card's resources cannot pay for this card ("Resources in Na'asiyah's resource pool cannot be used to pay for allies").
export function cannotPay(state: ScenarioState, payerId: string, cardId: string, ctx: ReduceContext): boolean {
  const payer = state.cards[payerId];
  if (!payer || payer.controller == null) return false;
  const seat = payer.controller;
  return ownRules(state, payerId, "CannotPayFor", ctx).some((rule) => fits(state, cardId, rule.pick, seat, ctx));
}

// A card of the seat that is not a hero and whose own pool may pay for this card (PaysFor on an ally in play).
export function isAllyPool(state: ScenarioState, payerId: string, cardId: string, ctx: ReduceContext): boolean {
  const payer = state.cards[payerId];
  if (!payer || payer.zone !== "play" || payer.controller == null) return false;
  const seat = payer.controller;
  return ownRules(state, payerId, "PaysFor", ctx).some((rule) => fits(state, cardId, rule.pick, seat, ctx) && !cannotPay(state, payerId, cardId, ctx));
}

// The seat's allies whose pools may pay for the card (none when no card is being played).
export function allyPools(state: ScenarioState, seat: number, cardId: string | undefined, ctx: ReduceContext): string[] {
  if (cardId == null) return [];
  return (state.seats[seat]?.play ?? []).filter((id) => isAllyPool(state, id, cardId, ctx));
}

// A pool that may hold resources to pay with: a hero of the seat, or an ally pool for this card.
export function payerOk(state: ScenarioState, payerId: string, seat: number, cardId: string | undefined, ctx: ReduceContext): boolean {
  const payer = state.cards[payerId];
  if (payer && cardId != null && openPool(state, payerId, cardId, ctx)) return !resourcesLocked(state, payerId);
  if (!payer || payer.controller !== seat) return false;
  return (payer.zone === "heroes" || (cardId != null && isAllyPool(state, payerId, cardId, ctx))) && !resourcesLocked(state, payerId);
}

// The cards that spent resources this round (Tighten Our Belts), and the seats that did, announced as `resourcesSpent` with the number spent in a game whose cards hear it ("After the engaged player spends any number of
// resources", 12153:A:2). Each payment is one spend: a card played, an ability paid for, a cancel paid for.
export function noteSpent(state: ScenarioState, payments: readonly Payment[], ctx: ReduceContext): ScenarioState {
  return recordSpent(state, payments, ctx, true);
}

// The payment of a card's play: as noteSpent, without the `heroPoolSpent` event ("for a purpose other than paying to play a card", 305152:A:2).
export function noteSpentToPlay(state: ScenarioState, payments: readonly Payment[], ctx: ReduceContext): ScenarioState {
  return recordSpent(state, payments, ctx, false);
}

// Resources an effect spent from one hero's pool (SpendFromPool): only `heroPoolSpent` is announced, in a game whose cards hear it, so a game with no such card replays as before.
export function notePoolSpent(state: ScenarioState, heroId: string, amount: number, ctx: ReduceContext): ScenarioState {
  return amount > 0 && gameReads(state, ctx, '"trigger":"heroPoolSpent"') ? announcePoolSpent(state, [{ heroId, amount }]) : state;
}

function recordSpent(state: ScenarioState, payments: readonly Payment[], ctx: ReduceContext, announcePool: boolean): ScenarioState {
  const spent = payments.filter((payment) => payment.amount > 0);
  const ids = spent.map((payment) => payment.heroId);
  if (ids.length === 0) return state;
  const seatsHeard = gameReads(state, ctx, '"trigger":"resourcesSpent"') ? announceSpent(state, spent) : state;
  // Forage for Food (10082:A:1) hears each hero whose pool paid, once for the payment.
  const heroesHeard = gameReads(seatsHeard, ctx, '"trigger":"heroResourcesSpent"') ? announceHeroesSpent(seatsHeard, spent) : seatsHeard;
  // Beorn's Welcome (305152:A:2) hears a hero whose pool paid for anything but playing a card (noteSpentToPlay leaves it out).
  const announced = announcePool && gameReads(heroesHeard, ctx, '"trigger":"heroPoolSpent"') ? announcePoolSpent(heroesHeard, spent) : heroesHeard;
  if (!gameReads(announced, ctx, '"unspent":true')) return announced;
  const before = announced.spent?.round === announced.round ? announced.spent.ids : [];
  return { ...announced, spent: { round: announced.round, ids: [...new Set([...before, ...ids])] } };
}

// One `resourcesSpent` event for each seat whose pools paid, with the number it spent.
function announceSpent(state: ScenarioState, spent: readonly Payment[]): ScenarioState {
  const bySeat = new Map<number, number>();
  for (const payment of spent) {
    const seat = state.cards[payment.heroId]?.controller;
    if (seat != null) bySeat.set(seat, (bySeat.get(seat) ?? 0) + payment.amount);
  }
  let next = state;
  for (const [seat, amount] of bySeat) next = queueEvent(next, { trigger: "resourcesSpent", seat, amount });
  return next;
}

// One `heroResourcesSpent` event for each hero whose pool paid, with the number it spent (families/angmar; "takes X damage. X is equal to the number of resources spent", 132051:A:1).
function announceHeroesSpent(state: ScenarioState, spent: readonly Payment[]): ScenarioState {
  const byHero = new Map<string, number>();
  for (const payment of spent) byHero.set(payment.heroId, (byHero.get(payment.heroId) ?? 0) + payment.amount);
  let next = state;
  for (const [heroId, amount] of byHero) next = queueEvent(next, { trigger: "heroResourcesSpent", seat: state.cards[heroId]?.controller ?? null, cardId: heroId, amount });
  return next;
}

// One `heroPoolSpent` event for each hero whose pool paid, with the number it spent (eorl/muster; the subject is the hero, the seat its controller).
function announcePoolSpent(state: ScenarioState, spent: readonly Payment[]): ScenarioState {
  let next = state;
  for (const heroId of new Set(spent.map((payment) => payment.heroId))) next = queueEvent(next, { trigger: "heroPoolSpent", seat: state.cards[heroId]?.controller ?? null, cardId: heroId });
  return next;
}

export function spentThisRound(state: ScenarioState, id: string): boolean {
  return state.spent?.round === state.round && state.spent.ids.includes(id);
}

// This round's quest is remembered, in a game that reads it: who committed (the mark on the card ends with the quest phase, the record
// with the round), whose quest succeeded ("If you quest successfully this phase", "After Hirgon quests successfully") and, in a game that reads
// `questFailed`, whose quest failed ("If you quested unsuccessfully this round", 12169:A:2).
export function noteEvent(state: ScenarioState, event: GameEvent, ctx: ReduceContext): ScenarioState {
  // A player card's effect added resources to a hero's pool or moved them there: the hero's gain is noted for the round, in a game that reads it (families/eorl/havens/gains.ts).
  if (event.trigger === "resourcesAdded" || event.trigger === "resourcesMoved") return event.cardId ? noteGain(state, event.cardId, event.other ?? null, ctx) : state;
  if ((event.trigger !== "questSucceeded" && event.trigger !== "committed" && event.trigger !== "questFailed") || event.seat == null) return state;
  const now = state.quested?.round === state.round ? state.quested : { round: state.round, committed: [], succeeded: [] };
  if (event.trigger === "questFailed") {
    if (!gameReads(state, ctx, '"kind":"questFailed"')) return state;
    return (now.failed ?? []).includes(event.seat) ? state : { ...state, quested: { ...now, failed: [...(now.failed ?? []), event.seat] } };
  }
  // The commitments are kept for `questSucceeded` and for `committedThisRound` (04139:B:1, families/flame/index.ts).
  // A record whose pick reads `questedThisRound` (Haleth, "After Haleth quests successfully") needs them too.
  const reads = gameReads(state, ctx, '"kind":"questSucceeded"') || gameReads(state, ctx, '"questedThisRound":true');
  if (event.trigger === "committed" && !reads && !gameReads(state, ctx, '"kind":"committedThisRound"')) return state;
  if (event.trigger !== "committed" && !reads) return state;
  if (event.trigger === "committed") return event.cardId ? { ...state, quested: { ...now, committed: [...now.committed, event.cardId] } } : state;
  return now.succeeded.includes(event.seat) ? state : { ...state, quested: { ...now, succeeded: [...now.succeeded, event.seat] } };
}

// A character removed from the quest no longer quests: "quests successfully" is read from who is committed when the quest resolves (rr.step-3-4). The event
// removedFromQuest is queued only while a card hears it, so the removal itself takes the character out of the round's record.
// Once the quest has resolved the character has quested: a removal then (a card the next stage reveals) leaves the record.
export function forgetCommitted(state: ScenarioState, cardId: string): ScenarioState {
  const now = state.quested;
  return !state.questResolved && now?.round === state.round && now.committed.includes(cardId) ? { ...state, quested: { ...now, committed: now.committed.filter((id) => id !== cardId) } } : state;
}

// The `questSucceeded` condition: the seat's quest succeeded this round; with `committed`, the card was committed to it.
export function questSucceeded(state: ScenarioState, seat: number, cardId: string | null, committed: boolean): boolean {
  const now = state.quested;
  if (now?.round !== state.round || !now.succeeded.includes(seat)) return false;
  return !committed || (cardId != null && now.committed.includes(cardId));
}

// Resource phase (rr.step-1-2): a card that is not a hero and "collects 1 resource each resource phase" adds them to its pool.
export function collectAllyResources(state: ScenarioState, seat: number, steps: EngineStep[], cause: Cause): ScenarioState {
  let next = state;
  for (const id of state.seats[seat]?.play ?? []) {
    const amount = heldAmount(next, id, "collectsResources");
    const card = next.cards[id];
    if (!card || amount <= 0) continue;
    next = updateCard(next, id, { resources: card.resources + amount });
    for (let count = 0; count < amount; count += 1) steps.push({ kind: "gainResource", seat, heroId: id, cause });
  }
  return next;
}
