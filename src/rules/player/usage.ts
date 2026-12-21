// Rules: rr.limits, rr.triggering-condition (data/rules/entries.json).
import type { Cost, Effect, Limit } from "../../catalog/boundary.ts";
import { costsOf } from "../../catalog/costs.ts";

import { playCost } from "./attach.ts";
import type { EngineStep, Payment } from "../core/intents.ts";
import type { ReduceContext } from "../interpret/interpret.ts";
import { familyTriggerBar } from "../interpret/family-hooks.ts";
import { readyNamedCard } from "../interpret/restrictions.ts";
import { destroyCard, placeDamage, raiseThreat } from "../core/keywords.ts";
import { deckPlayHero, markDeckPlay } from "./deck-play.ts";
import { hasResourceMatch, heroPays, validatePayments } from "./payments.ts";
import { distinctHeroesReason } from "./cost-rules.ts";
import { allyPools, noteSpent, noteSpentToPlay } from "../families/costs/pay.ts";
import { noChangeReason } from "./potential.ts";
import { addToVictory, victoryFull } from "../families/sidequests/victory.ts";
import { eventPlayReason } from "../families/costs/play.ts";
import { isPlayerCard, printedOf, type Sphere } from "../core/printed.ts";
import type { CardInstance, GameEvent, ScenarioState } from "../core/state.ts";
import { flagged, inPlay, livingSeats, updateCard } from "../core/state.ts";
import { moveCard } from "../core/zones.ts";
import { beginDeckDiscard, discardTopCard, discardsOneAtATime } from "../families/deck/one-at-a-time.ts";
import { exhaustAnnounced } from "../windows/exhaust.ts";
import { doubledAmount } from "../families/alep-standalone/mirror/double.ts";
import { announceTopDiscard } from "../families/deck/pressure.ts";
import { currentCause, effectCause } from "../core/cause.ts";
import { campaignUsed, noteCampaignUse } from "../families/campaign/used.ts";

// Costs and limits on an Action or a Response. A cost is paid when the effect is triggered, before
// it resolves. A limit is spent by the use, whether or not the effect then does anything.

type LimitRule = { times: number; per: "phase" | "round" | "attack" | "game"; eachPlayer?: boolean; group?: boolean; campaign?: boolean };

const LIMITS: Readonly<Record<Limit, LimitRule>> = {
  oncePerPhase: { times: 1, per: "phase" },
  oncePerRound: { times: 1, per: "round" },
  oncePerRoundEachPlayer: { times: 1, per: "round", eachPlayer: true },
  twicePerPhase: { times: 2, per: "phase" },
  twicePerRound: { times: 2, per: "round" },
  thricePerRound: { times: 3, per: "round" },
  fourPerRound: { times: 4, per: "round" },
  thricePerPhase: { times: 3, per: "phase" },
  fivePerPhase: { times: 5, per: "phase" },
  oncePerAttack: { times: 1, per: "attack" },
  twicePerAttack: { times: 2, per: "attack" },
  oncePerGame: { times: 1, per: "game" },
  oncePerCampaign: { times: 1, per: "game", campaign: true },
  oncePerGameGroup: { times: 1, per: "game", group: true },
  thricePerGameGroup: { times: 3, per: "game", group: true },
  oncePerRoundGroupEachPlayer: { times: 1, per: "round", eachPlayer: true, group: true },
  oncePerPhaseGroupEachPlayer: { times: 1, per: "phase", eachPlayer: true, group: true },
};

// The attack in progress, as a key a once-per-attack use is recorded under.
function attackKey(state: ScenarioState): string | undefined {
  const enemy = state.pendingAttack?.enemyId ?? state.pendingStrike?.enemyId;
  return enemy ? `${state.round}:${state.phase}:${enemy}` : undefined;
}

// The id a limit's uses are recorded under: the record's own, or the group's string when records of one card print one limit between them (`limitGroup`).
const limitKey = (effect: Effect): string => effect.limitGroup ?? effect.id;

// A limit counts the uses of this record on this card (on any card, for a group limit) in this round, in this phase for a
// phase limit, in this attack, or in the whole game, by this player for a per-player limit (rr.limits). A per-game limit is
// the player's, whichever copy of the card they used it on (rr.limits: "regardless of which card is used").
export function limitSpent(state: ScenarioState, effect: Effect, sourceId: string, seat: number): boolean {
  if (!effect.limit) return false;
  const rule = LIMITS[effect.limit];
  if (rule.campaign && campaignUsed(state, sourceId)) return true;
  const attack = attackKey(state);
  const used = state.uses.filter(
    (use) =>
      use.effectId === limitKey(effect) &&
      (rule.group || use.sourceId === sourceId || (rule.per === "game" && use.seat === seat)) &&
      (rule.per === "game" || use.round === state.round) &&
      (rule.per !== "phase" || use.phase === state.phase) &&
      (rule.per !== "attack" || use.attack === attack) &&
      (!rule.eachPlayer || use.seat === seat),
  ).length;
  // "Replace each instance of 'once per phase' or 'once per round' ... with 'twice'" (Elendilmir, 306187:A:3): the card's own once-per-phase and once-per-round limits take one more use; uses made earlier count.
  const doubled = (effect.limit === "oncePerPhase" || effect.limit === "oncePerRound") && flagged(state, sourceId, "limitsDoubled") ? 1 : 0;
  return used >= rule.times + doubled;
}

// Heroes of the seat that can pay `sphere` and the resources they hold. `only` keeps the one hero a cost names.
function pool(state: ScenarioState, seat: number, sphere: Sphere | null, ctx: ReduceContext, forCard?: string, only?: string | null): number {
  // One card's own pool pays, an ally's too ("Pay 2 resources from Treebeard's pool"); allies whose pool pays for the card
  // count beside the heroes (families/costs/pay.ts).
  if (only != null && sphere == null) return state.cards[only]?.resources ?? 0;
  let total = 0;
  for (const id of [...(state.seats[seat]?.heroes ?? []), ...allyPools(state, seat, forCard, ctx)]) {
    const hero = state.cards[id];
    if (only !== undefined && id !== only) continue;
    if (hero && heroPays(state, id, sphere, ctx, forCard)) total += hero.resources;
  }
  return total;
}

// The one card whose pool must pay a resource cost (`from: self` or `host`), or undefined when any hero may.
export function costPayer(state: ScenarioState, cost: Extract<Cost, { kind: "resources" }>, source: CardInstance): string | null | undefined {
  if (cost.from === "self") return source.id;
  if (cost.from === "host") return source.host;
  return undefined;
}

// A resource cost paid from one card's own pool takes any of its resources; otherwise the sphere must match.
export function costSphere(cost: Extract<Cost, { kind: "resources" }>, source: CardInstance, ctx: ReduceContext): Sphere | null {
  if (cost.from && !cost.sphere) return null;
  return cost.sphere ?? printedOf(ctx.cards, source.code).sphere;
}

// A number a cost prints, read as the card holds it: a hero The One Ring doubles reads its chosen number twice itself, a cost number included (505044:A:3).
const printedNumber = (state: ScenarioState, sourceId: string, amount: number): number => (state.mirror?.doubled ? doubledAmount(state, sourceId, amount) : amount);

function payable(state: ScenarioState, cost: Cost, source: CardInstance, seat: number, ctx: ReduceContext): boolean {
  switch (cost.kind) {
    case "exhaustSelf":
      return !source.exhausted && !flagged(state, source.id, "cannotExhaust");
    case "exhaustHost": {
      const host = source.host ? state.cards[source.host] : undefined;
      return host != null && !host.exhausted && !flagged(state, host.id, "cannotExhaust");
    }
    case "exhaustCode":
      return Object.values(state.cards).some((card) => card.code === cost.code && inPlay(card.zone) && !card.exhausted && (card.controller ?? seat) === seat);
    case "exhaustNamed":
      return readyNamedCard(state, ctx, { kind: "byName", name: cost.name }, seat) != null;
    // An attachment whose host just left play answers from its owner's discard pile (families/attachments/hold.ts hostDefeated).
    case "addSelfToVictory":
      if (cost.fromHand === true) return source.zone === "hand" && !victoryFull(state, source.id, ctx);
      // A card in play adds itself only while the display holds fewer copies than its limit allows ("Limit 3 copies of Golden Hair in the victory display", 505003:A:1).
      return (inPlay(source.zone) || source.zone === "discard") && !victoryFull(state, source.id, ctx);
    case "discardSelf":
    case "damageSelf":
    case "returnSelfToHand":
      return inPlay(source.zone);
    case "raiseThreat":
      return true;
    case "discardDeckTop":
      return (state.seats[seat]?.deck.length ?? 0) >= printedNumber(state, source.id, cost.amount);
    case "resources": {
      const payer = costPayer(state, cost, source);
      if (payer === null) return false;
      return pool(state, seat, costSphere(cost, source, ctx), ctx, undefined, payer) >= printedNumber(state, source.id, cost.amount);
    }
    case "playEvent": {
      // Its play restrictions and its resource match first: a 0-cost event is offered only when it could be played.
      if (eventPlayReason(state, source.id, seat, ctx)) return false;
      const price = playCost(state, source.id, seat, ctx);
      const sphere = printedOf(ctx.cards, source.code).sphere;
      // A card that costs nothing still needs a hero with its resource icon (rr.resource-match), as the payment check says.
      return price != null && hasResourceMatch(state, seat, sphere, ctx, source.id) && pool(state, seat, sphere, ctx, source.id) >= price;
    }
  }
}

// True when the effect may be offered for an event: its source is there, its limit is not spent, and every cost but resources
// could be paid. A resource cost is not read here: in a response window another Response may yet add the resources it needs
// (rr.triggering-condition: the responses of one occurrence are used in any order), and `usable` decides what the window
// lists at each turn.
export function offerable(state: ScenarioState, effect: Effect, sourceId: string, seat: number, ctx: ReduceContext): boolean {
  const source = state.cards[sourceId];
  if (!source || limitSpent(state, effect, sourceId, seat)) return false;
  return costsOf(effect).every((cost) => cost.kind === "resources" || cost.kind === "playEvent" || payable(state, cost, source, seat, ctx));
}

// True when the costs could be paid, the limit is not spent and a player card's effect could change the game state (rr.triggered-ability, rr.cost: read before the cost is
// paid). Used to decide what to offer; `event` is the one a Response answers.
export function usable(state: ScenarioState, effect: Effect, sourceId: string, seat: number, ctx: ReduceContext, event?: GameEvent): boolean {
  const source = state.cards[sourceId];
  if (!source || limitSpent(state, effect, sourceId, seat)) return false;
  return familyTriggerBar(state, effect, sourceId, seat, ctx) == null && costsOf(effect).every((cost) => payable(state, cost, source, seat, ctx)) && noChangeReason(state, effect, sourceId, seat, ctx, event) == null;
}

// Why this use is refused, or null. `payments` is what the player offers toward a resource cost.
export function usageReason(
  state: ScenarioState,
  effect: Effect,
  sourceId: string,
  seat: number,
  payments: readonly Payment[],
  ctx: ReduceContext,
  answered?: GameEvent,
): string | null {
  const source = state.cards[sourceId];
  if (!source) return "That effect cannot be triggered";
  if (limitSpent(state, effect, sourceId, seat)) return "That effect has already been used";
  const barred = familyTriggerBar(state, effect, sourceId, seat, ctx);
  if (barred != null) return barred;
  const costs = costsOf(effect);
  const event = costs.find((cost) => cost.kind === "playEvent");
  if (event) {
    const refused = eventPlayReason(state, sourceId, seat, ctx);
    if (refused) return refused;
    const price = playCost(state, sourceId, seat, ctx);
    if (price == null) return "That card has no printed cost";
    // A cost that goes with the event's own ("add ~ to the victory display to ...") must be payable too.
    for (const cost of costs) if (cost.kind === "addSelfToVictory" && !payable(state, cost, source, seat, ctx)) return "That cost cannot be paid";
    return validatePayments(state, payments, { seat, sphere: printedOf(ctx.cards, source.code).sphere, amount: price, forCard: sourceId }, ctx) ?? distinctHeroesReason(state, sourceId, payments, ctx);
  }
  for (const cost of costs) if (cost.kind !== "resources" && !payable(state, cost, source, seat, ctx)) return "That cost cannot be paid";
  const unchanged = noChangeReason(state, effect, sourceId, seat, ctx, answered);
  if (unchanged) return unchanged;
  const resources = costs.find((cost): cost is Extract<Cost, { kind: "resources" }> => cost.kind === "resources");
  if (!resources) return payments.length > 0 ? "That effect has no resource cost" : null;
  const payer = costPayer(state, resources, source);
  if (payer === null) return "That cost cannot be paid";
  if (payer !== undefined && payments.some((payment) => payment.heroId !== payer && payment.amount > 0)) return "Only that card's resources can pay";
  if (payer !== undefined) {
    // One card's own pool pays: its controller spends any of its resources (it need not be a hero of the actor's).
    const sum = payments.reduce((total, payment) => total + payment.amount, 0);
    const owed = printedNumber(state, source.id, resources.amount);
    if (sum !== owed) return sum > owed ? "Overpay" : "Underpay";
    return (state.cards[payer]?.resources ?? 0) >= sum ? null : "That card does not have those resources";
  }
  return validatePayments(state, payments, { seat, sphere: costSphere(resources, source, ctx), amount: printedNumber(state, source.id, resources.amount) }, ctx);
}

// Pays the costs and records the use. Call it only after usageReason accepted the use.
export function payUsage(
  state: ScenarioState,
  effect: Effect,
  sourceId: string,
  payments: readonly Payment[],
  ctx: ReduceContext,
  steps: EngineStep[],
  seat = 0,
): ScenarioState {
  let next = state;
  const source = next.cards[sourceId];
  // An exhaust cost of a player card is "part of a player card effect" (308008:A:2).
  const byCard = source != null && isPlayerCard(printedOf(ctx.cards, source.code)) ? { byPlayerCard: true as const } : {};
  for (const cost of costsOf(effect)) {
    switch (cost.kind) {
      case "exhaustSelf":
        next = exhaustAnnounced(next, sourceId, ctx, {}, byCard);
        break;
      case "exhaustHost": {
        const host = next.cards[sourceId]?.host;
        if (host) next = exhaustAnnounced(next, host, ctx, {}, byCard);
        break;
      }
      case "exhaustCode": {
        const ring = Object.values(next.cards).find((card) => card.code === cost.code && inPlay(card.zone) && !card.exhausted && (card.controller ?? seat) === seat);
        if (ring) next = exhaustAnnounced(next, ring.id, ctx, {}, byCard);
        break;
      }
      case "exhaustNamed": {
        const named = readyNamedCard(next, ctx, { kind: "byName", name: cost.name }, seat);
        if (named) next = exhaustAnnounced(next, named.id, ctx, {}, byCard);
        break;
      }
      case "addSelfToVictory":
        next = addToVictory(next, sourceId, ctx);
        break;
      case "discardSelf":
        next = destroyCard(next, sourceId, ctx.cards, steps);
        break;
      case "damageSelf":
        next = placeDamage(next, sourceId, printedNumber(next, sourceId, cost.amount), ctx.cards, steps, "player", currentCause(steps, effectCause(effect)));
        break;
      case "returnSelfToHand": {
        const card = next.cards[sourceId];
        if (card?.controller != null) next = moveCard(next, sourceId, { zone: "hand", seat: card.owner ?? card.controller });
        break;
      }
      case "raiseThreat":
        // The cost of a Response taken before its frame is pushed has no running effect: it is the record's own (40005:B:3, "raise your threat by 4").
        for (const raised of cost.each === true ? livingSeats(next) : [seat]) next = raiseThreat(next, raised, printedNumber(next, sourceId, cost.amount), steps, currentCause(steps, effectCause(effect)));
        break;
      case "discardDeckTop": {
        // Each card is announced ("After ~ is discarded from your deck", families/deck/moves.ts).
        // The deck is the one being paid from (`next`), read before the cards move.
        // While a card in the game hears a card discarded from a deck, they go one card at a time (families/deck/one-at-a-time.ts).
        if (discardsOneAtATime(next, seat, printedNumber(next, sourceId, cost.amount), sourceId, ctx)) {
          next = beginDeckDiscard(next, seat, printedNumber(next, sourceId, cost.amount), {});
          break;
        }
        const top = (next.seats[seat]?.deck ?? []).slice(0, printedNumber(next, sourceId, cost.amount));
        for (let at = 0; at < top.length; at += 1) next = discardTopCard(next, seat).state;
        next = announceTopDiscard(next, seat, top.length, ctx);
        break;
      }
      case "playEvent":
        // A Response event played from the top of the deck (Gandalf, 142002) spends that permission and is held like a card
        // in the hand until its effect is done.
        if (source?.zone === "deck" && source.controller != null) {
          const permission = deckPlayHero(next, source.controller, ctx);
          if (permission) next = markDeckPlay(next, permission);
          next = moveCard(next, sourceId, { zone: "hand", seat: source.controller });
        }
        next = noteSpentToPlay(spend(next, payments), payments, ctx);
        break;
      case "resources":
        next = noteSpent(spend(next, payments), payments, ctx);
        break;
    }
  }
  if (!effect.limit || !source) return next;
  const rule = LIMITS[effect.limit];
  const attack = attackKey(state);
  const use = {
    effectId: limitKey(effect),
    sourceId,
    round: next.round,
    phase: next.phase,
    ...(rule.eachPlayer || (rule.per === "game" && !rule.group) ? { seat } : {}),
    ...(rule.per === "game" ? { game: true } : {}),
    ...(rule.per === "attack" && attack ? { attack } : {}),
  };
  return noteCampaignUse({ ...next, uses: [...next.uses, use] }, effect, sourceId);
}

/** The card the source was attached to before its cost was paid, when paying took it off ("Discard Cram to ready attached hero", 131011:A:2): the effect's "attached hero" still names it. */
export function hostLostToCost(before: ScenarioState, paid: ScenarioState, sourceId: string): { host?: string } {
  const host = before.cards[sourceId]?.host;
  return host && paid.cards[sourceId]?.host !== host ? { host } : {};
}

// A Forced or triggered effect with a limit spends it when it resolves ("Limit once per game", 01130:A:4): the use is recorded as a
// player's Response's is, and `limitSpent` keeps the effect from firing again (rules/windows/triggers.ts).
export function noteForcedUse(state: ScenarioState, effect: Effect, sourceId: string, seat: number): ScenarioState {
  if (!effect.limit) return state;
  const rule = LIMITS[effect.limit];
  const attack = attackKey(state);
  const use = {
    effectId: limitKey(effect),
    sourceId,
    round: state.round,
    phase: state.phase,
    ...(rule.eachPlayer || (rule.per === "game" && !rule.group) ? { seat } : {}),
    ...(rule.per === "game" ? { game: true } : {}),
    ...(rule.per === "attack" && attack ? { attack } : {}),
  };
  return noteCampaignUse({ ...state, uses: [...state.uses, use] }, effect, sourceId);
}

function spend(state: ScenarioState, payments: readonly Payment[]): ScenarioState {
  let next = state;
  for (const payment of payments) {
    const hero = next.cards[payment.heroId];
    if (hero) next = updateCard(next, payment.heroId, { resources: hero.resources - payment.amount });
  }
  return next;
}

// Uses from earlier rounds can never block anything again, except a once-per-game use.
export function pruneUses(state: ScenarioState): ScenarioState {
  const kept = state.uses.filter((use) => use.round === state.round || use.game === true);
  return kept.length === state.uses.length ? state : { ...state, uses: kept };
}
