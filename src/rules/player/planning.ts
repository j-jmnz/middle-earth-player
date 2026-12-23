// Rules: rr.planning-phase, rr.step-2-2, rr.step-2-3, rr.resource-match, ltp.planning-order, rr.triggered-ability, ltp.paying-costs-multiple,
// ltp.unique-cards, ltp.neutral-cards (data/rules/entries.json).
import { markElsewhere, markFromDiscard, withPlayed } from "../core/played.ts";
import { gameReads } from "../core/game-reads.ts";
import type { Effect } from "../../catalog/boundary.ts";

import { enforceRestricted, hostTakesControl, playCost } from "./attach.ts";
import { grantedFromDiscard, payDiscardGrant } from "../families/fellsummer/discard.ts";
import { discardGrantHosts, discardGranted, spendDiscardGrant } from "../families/angmar/discard-play.ts";
import { discardsLocked } from "../families/angmar/lock.ts";
import { announceEventAction } from "../families/deck/pressure.ts";
import { playLimit, playLimitReason } from "../families/dungeon/limit.ts";
import { effectCause, ruleCause } from "../core/cause.ts";
import { deckPlayHero, deckTopFaceUp, markDeckPlay, playableFromDeck } from "./deck-play.ts";
import { holds } from "../interpret/conditions.ts";
import { familyPlayRefusal } from "../interpret/family-hooks.ts";
import { effectsOf } from "../windows/listen.ts";
import { distinctHeroesReason, spendDiscount } from "./cost-rules.ts";
import { pushEffectFrame } from "../interpret/effect-frames.ts";
import { playElsewhere, playPlaces } from "../families/attachments/play.ts";
import { payerOk } from "../families/costs/pay.ts";
import { exhaustSlack, extraCostReason } from "../families/costs/play.ts";
import { alternativeActions, eventLimitReason, noteEventLimits, payingSlack } from "../families/deck/play.ts";
import { gainedDoomed } from "../families/deck/gains-doomed.ts";
import { doomedRaise } from "../families/deck/rules.ts";
import { deferDoomed } from "../families/player-objectives/shield.ts";
import { chosenX, maxX } from "../families/misc/cost.ts";
import { playBlocked } from "../families/sidequests/contract.ts";
import { enterStaging, inPlayLimitReason } from "../families/sidequests/play.ts";
import type { EngineStep, PlayerIntent } from "../core/intents.ts";
import type { ReduceContext } from "../interpret/interpret.ts";
import { eventActionReason } from "./potential.ts";
import { announceEventResolved, queueEvent } from "../windows/queue.ts";
import { playerCardEffectCanChoose, raiseThreat, uniqueBlocked } from "../core/keywords.ts";
import { planningTurn } from "../windows/pass.ts";
import { hasResourceMatch, heroPays } from "./payments.ts";
import { playsOntoHost, printedOf, type PrintedCard } from "../core/printed.ts";
import { attachBlocked } from "../interpret/restrictions.ts";
import type { ScenarioState } from "../core/state.ts";
import { flagged, livingSeats, updateCard } from "../core/state.ts";
import { attachTo, moveCard } from "../core/zones.ts";

export function playCard(
  state: ScenarioState,
  intent: Extract<PlayerIntent, { type: "PlayCard" }>,
  ctx: ReduceContext,
  steps: EngineStep[],
): ScenarioState {
  let next = state;
  for (const payment of intent.payments) {
    const hero = next.cards[payment.heroId];
    if (!hero) continue;
    next = updateCard(next, payment.heroId, { resources: hero.resources - payment.amount });
  }
  let instance = next.cards[intent.cardId];
  if (!instance) return next;
  const playedFrom = instance.zone;
  const printed = printedOf(ctx.cards, instance.code);
  const seat = state.activeSeat;
  // The top card of the deck, played as if it were in the hand: the permission is used up, and the card leaves the deck.
  if (instance.zone === "deck") {
    const permission = deckPlayHero(next, seat, ctx);
    if (permission) next = markDeckPlay(next, permission);
    next = moveCard(next, intent.cardId, { zone: "hand", seat });
    instance = next.cards[intent.cardId] ?? instance;
  }
  // A card its text lets its owner play from the discard pile is played from there as if it were in the hand.
  const fromDiscard = instance.zone === "discard";
  // The card's own permission (`PlayFromDiscard`) is the one used while it is allowed and not spent this round; otherwise a grant is (Stalwart).
  const ownPermission = fromDiscard && ownDiscardPermission(state, instance.id, ctx);
  // A grant in the victory display (Fulfil Your Oath) plays an ally from the discard pile for a threat raise (families/fellsummer/discard.ts).
  if (fromDiscard && !ownPermission && !intent.hostId && grantedFromDiscard(state, seat, ctx).includes(intent.cardId)) next = payDiscardGrant(next, seat, intent.cardId, ctx, steps);
  if (instance.zone === "discard") {
    // The permission an attachment came from the discard pile on is used up with it.
    if (!ownPermission && intent.hostId) next = spendDiscardGrant(next, intent.hostId);
    next = moveCard(next, intent.cardId, { zone: "hand", seat });
    instance = next.cards[intent.cardId] ?? instance;
  }
  // The discount it used is spent, and the card joins this round's plays.
  next = spendDiscount(next, intent.cardId, seat, ctx, playedFrom);
  next = withPlayed(next, intent.cardId, instance.code, seat);
  if (playedFrom !== "hand" && gameReads(next, ctx, '"breePlayedElsewhere"')) next = markElsewhere(next, intent.cardId);
  if (ownPermission && gameReads(next, ctx, '"PlayFromDiscard","oncePerRound":true')) next = markFromDiscard(next, intent.cardId);
  // Doomed X: each player raises their threat by X when the card is played (rr.doomed-x), less a reduction the seat holds for
  // its next Doomed event (families/deck/rules.ts).
  const doomed = doomedRaise(next, seat, printed, gainedDoomed(next, intent.cardId, seat, ctx));
  next = doomed.state;
  // Tower of Orthanc asks before the raise: the raise then waits for the settle sweep (families/player-objectives/shield.ts).
  const deferred = deferDoomed(next, seat, intent.cardId, intent.hostId, doomed.amount, ctx);
  if (deferred) next = deferred;
  else if (doomed.amount > 0) {
    for (const index of livingSeats(next)) next = raiseThreat(next, index, doomed.amount, steps, ruleCause("rr.doomed-x"));
  }
  if (printed.type === "event") {
    const x = printed.costX ? intent.payments.reduce((sum, payment) => sum + payment.amount, 0) : undefined;
    return playEvent(queueEvent(next, { trigger: "played", seat, cardId: intent.cardId }), intent.cardId, seat, ctx, steps, x);
  }
  // A player side quest is placed in the staging area (families/sidequests/play.ts).
  if (printed.type === "player-side-quest") return enterStaging(next, intent.cardId, seat, steps);
  // An attachment played unattached, onto a threat dial, or guarded (families/attachments/play.ts).
  const elsewhere = playsOntoHost(printed) ? playElsewhere(next, intent.cardId, intent.hostId, seat, ctx, steps) : null;
  if (elsewhere) return elsewhere;
  next = moveCard(next, intent.cardId, { zone: "play", seat });
  next = updateCard(next, intent.cardId, { exhausted: entersExhausted(state, ctx, instance.code) });
  if (playsOntoHost(printed) && intent.hostId) {
    // Played on another player's character, it is that player's to control (rr.attachment-cards).
    next = hostTakesControl(attachTo(next, intent.cardId, intent.hostId), intent.cardId, ctx);
    next = queueEvent(next, { trigger: "played", seat, cardId: intent.cardId });
    // An attachment played enters play too (rr.in-play-and-out-of-play).
    next = queueEvent(next, { trigger: "enteredPlay", seat, cardId: intent.cardId });
    return enforceRestricted(next, intent.hostId, ctx, steps);
  }
  // The card is announced to the Responses that hear it: it was played, and it entered play.
  next = queueEvent(next, { trigger: "played", seat, cardId: intent.cardId });
  return queueEvent(next, { trigger: "enteredPlay", seat, cardId: intent.cardId });
}

// An Action used from the discard pile (`fromDiscard`) is an ability of the card, not a part of its play from the hand.
function actionRecords(ctx: ReduceContext, code: string): Effect[] {
  return effectsOf(ctx, code).filter((effect) => effect.timing === "action" && effect.fromDiscard !== true);
}

// The effects of an event whose condition holds now.
function runningActions(state: ScenarioState, cardId: string, seat: number, ctx: ReduceContext): Effect[] {
  const code = state.cards[cardId]?.code ?? "";
  const scope = { actor: seat, sourceId: cardId, returned: 0 };
  return actionRecords(ctx, code).filter((effect) => !effect.condition || holds(state, effect.condition, scope, ctx));
}

// The event's Action effects resolve in a frame of their own, so a choice can stop them. The card stays in the hand while
// they resolve (it cannot be a target of its own effect) and goes to the discard pile after, whatever happened to the effect.
function playEvent(state: ScenarioState, cardId: string, seat: number, ctx: ReduceContext, steps: EngineStep[], x?: number): ScenarioState {
  const running = runningActions(state, cardId, seat, ctx);
  const first = running[0];
  if (!first) return announceEventResolved(moveCard(state, cardId, { zone: "discard", seat }), seat, cardId);
  // Two Actions on different lines (an Action and a Valour Action): the player uses one (families/deck/play.ts).
  const choice = alternativeActions(running);
  const framed = pushEffectFrame(
    { ...noteEventLimits(state, running, cardId, seat, ctx, steps), window: null },
    {
      frame: "ResolveEffect",
      sourceId: cardId,
      actor: seat,
      peril: state.perilSeat != null,
      effectId: first.id,
      instructions: choice ?? running.flatMap((effect) => effect.instructions),
      causes: choice ? [effectCause(first)] : running.flatMap((effect) => effect.instructions.map(() => effectCause(effect))),
      cancel: null,
      blockCancel: null,
      finish: "discardSource",
      announceResolved: true,
      ...(x != null ? { x } : {}),
      ...(state.window ? { resume: { window: state.window, seat } } : {}),
    },
    steps,
  );
  // The event is an Action a player triggers (09040:A:1).
  return announceEventAction(framed, cardId, seat, ctx);
}

// Why an event cannot be played in this window: no Action of its has its condition hold (a Combat Action outside combat), or
// an effect has nothing to choose (rr.initiating-abilities-playing-cards, step 1: check play restrictions).
function eventReason(state: ScenarioState, cardId: string, seat: number, ctx: ReduceContext): string | null {
  const records = actionRecords(ctx, state.cards[cardId]?.code ?? "");
  if (records.length === 0) {
    // An event whose only records are Responses is played from its Response window, never as an ordinary play.
    const code = state.cards[cardId]?.code ?? "";
    const own = effectsOf(ctx, code);
    if (own.some((effect) => effect.timing === "response")) return "That card cannot be played";
    // An event with no record at all: as the engine applies it, its Action could not change the game state, so it is not
    // initiated (rr.triggered-ability: "can only be initiated if its effect has the potential to change the game state on
    // its own"; user decision 2026-10-26, brief, Effects, layer 3).
    if (own.length === 0) return "The app does not apply that card's text yet, so it cannot be played";
    return null;
  }
  const running = runningActions(state, cardId, seat, ctx);
  if (running.length === 0) return "That card cannot be played now";
  // "You can only play 1 copy of ~ each phase" (families/deck/play.ts).
  const limited = eventLimitReason(state, running, cardId, seat);
  if (limited) return limited;
  // The card is refused only when every Action it can run is (a card with two Actions to choose from is played for the one that can).
  const reasons = running.map((effect) => eventActionReason(state, effect.instructions, cardId, seat, ctx));
  return reasons.every((reason) => reason != null) ? (reasons[0] ?? null) : null;
}

// The constant records a card in hand carries about its own play: PlayOnlyIf, PlayFromDiscard, EntersPlayExhausted.
function playRules(ctx: ReduceContext, code: string) {
  return effectsOf(ctx, code)
    .filter((effect) => effect.timing === "constant")
    .flatMap((effect) => effect.instructions);
}

// "Enters play exhausted" (a constant on the card itself), or "Allies enter play exhausted" (a stage's constant, the table flag `alliesEnterExhausted`, 17157:B:1). Every caller passes the state the card enters from, before it moves.
export function entersExhausted(state: ScenarioState, ctx: ReduceContext, code: string): boolean {
  return playRules(ctx, code).some((instruction) => instruction.verb === "EntersPlayExhausted") || (flagged(state, "table", "alliesEnterExhausted") && printedOf(ctx.cards, code).type === "ally");
}

// The card may be played from its owner's discard pile; `only`: and from nowhere else.
function discardPlay(ctx: ReduceContext, code: string): { allowed: boolean; only: boolean; once: boolean } {
  const rule = playRules(ctx, code).find((instruction): instruction is Extract<typeof instruction, { verb: "PlayFromDiscard" }> => instruction.verb === "PlayFromDiscard");
  return { allowed: rule != null, only: rule?.only === true, once: rule?.oncePerRound === true };
}

// `oncePerRound` on PlayFromDiscard: this copy was already played from the discard pile this round (its entry in `state.played` says so, rr.limits).
function discardSpent(state: ScenarioState, cardId: string, ctx: ReduceContext): boolean {
  const card = state.cards[cardId];
  return card != null && discardPlay(ctx, card.code).once && (state.played ?? []).some((entry) => entry.id === cardId && entry.round === state.round && entry.discard === true);
}

// The card's own text lets it be played from the discard pile now: allowed, and a copy that is limited to once a round has not been played from there this round. A grant (Stalwart) is a permission of its own.
function ownDiscardPermission(state: ScenarioState, cardId: string, ctx: ReduceContext): boolean {
  const card = state.cards[cardId];
  return card != null && discardPlay(ctx, card.code).allowed && !discardSpent(state, cardId, ctx);
}

// The cards of the seat's discard pile that a card in play lets it play from there (Stalwart, the fellsummer grants), each once.
function discardGrants(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  return [...new Set([...discardGranted(state, seat, ctx), ...grantedFromDiscard(state, seat, ctx)])];
}

// The cards of the seat's discard pile its text lets it play from there.
export function discardPlayable(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  // The Power of Angmar: a card's own text cannot take it out of the discard pile (families/angmar/lock.ts).
  if (discardsLocked(state)) return [];
  const own = (state.seats[seat]?.discard ?? []).filter((id) => ownDiscardPermission(state, id, ctx));
  // An attachment Stalwart lets its hero's controller play from the discard pile (families/angmar/discard-play.ts).
  const granted = discardGrants(state, seat, ctx).filter((id) => !own.includes(id));
  return granted.length > 0 ? [...own, ...granted] : own;
}

// Whether a card in the active seat's hand may be played in the open window, before its host and its cost are looked at.
export function playWindowReason(state: ScenarioState, cardId: string, ctx: ReduceContext): string | null {
  if (state.window?.kind !== "pass" && state.window?.kind !== "frameAction") return "That intent is not legal in this window";
  const instance = state.cards[cardId];
  const fromDeck = instance?.zone === "deck" && playableFromDeck(state, cardId, state.activeSeat, ctx);
  const fromDiscard = instance?.zone === "discard" && !discardsLocked(state) && (ownDiscardPermission(state, instance.id, ctx) || discardGrants(state, state.activeSeat, ctx).includes(instance.id));
  // The faceup top card of the deck whose once-per-phase play is spent (142002:A:1) says so, not that it is out of the hand.
  const spentTop = instance?.zone === "deck" && !fromDeck && state.seats[state.activeSeat]?.deck[0] === cardId && deckTopFaceUp(state, state.activeSeat, ctx);
  if (spentTop && instance.controller === state.activeSeat) return "The top card of the deck was already played from this phase";
  if (!instance || (instance.zone !== "hand" && !fromDeck && !fromDiscard) || instance.controller !== state.activeSeat) return "That card is not in hand";
  if (instance.zone === "hand" && discardPlay(ctx, instance.code).only) return "That card can only be played from the discard pile";
  // "Play only if ..." (a play restriction, rr.initiating-abilities-playing-cards).
  const scope = { actor: state.activeSeat, sourceId: cardId, returned: 0 };
  for (const instruction of playRules(ctx, instance.code)) {
    if (instruction.verb === "PlayOnlyIf" && !holds(state, instruction.condition, scope, ctx)) return "That card's play restriction is not met";
  }
  const printed = printedOf(ctx.cards, instance.code);
  if (printed.type !== "ally" && !playsOntoHost(printed) && printed.type !== "event" && printed.type !== "player-side-quest") return "That card cannot be played";
  // A card with no printed cost (an ally with the Encounter keyword) is never played from the hand (rr.cost).
  if (printed.cost == null && !printed.costX) return "That card cannot be played";
  // Events are Actions: any action window. Allies and attachments are played in the planning phase only, by the
  // player whose planning window it is (rr.step-2-2).
  if (printed.type !== "event" && state.mode !== "planning") return "That intent is not legal in this window";
  if (printed.type !== "event" && planningTurn(state) !== state.activeSeat) return "Only the active player plays allies and attachments now";
  if (uniqueBlocked(state, printed, ctx.cards)) return "A second copy of that unique card cannot enter play";
  // A family that bars the card says why in its own words (the cards-a-phase limit of Mount Gundabad names its card and the number), before the general refusal below.
  const barred = familyPlayRefusal(state, cardId, ctx);
  if (barred) return barred;
  // "You cannot play non-unique allies" (a contract, families/sidequests/contract.ts).
  if (playBlocked(state, cardId, state.activeSeat, ctx)) return "A card in play forbids that card to be played";
  // "The players, as a group, cannot play more than 1 ally card each round" (families/dungeon/limit.ts).
  const limit = playLimit(state, cardId, ctx);
  if (limit) return playLimitReason(limit);
  if (!hasResourceMatch(state, state.activeSeat, printed.sphere, ctx, cardId)) return "No hero matches that card's sphere";
  // "Limit 2 copies of ~ in play" (families/sidequests/play.ts).
  const limited = inPlayLimitReason(state, cardId, ctx);
  if (limited) return limited;
  // An additional cost that cannot be paid (PlayCost, families/costs/play.ts).
  const extra = extraCostReason(state, cardId, state.activeSeat, ctx);
  if (extra) return extra;
  return printed.type === "event" ? eventReason(state, cardId, state.activeSeat, ctx) : null;
}

export function playReason(
  state: ScenarioState,
  intent: Extract<PlayerIntent, { type: "PlayCard" }>,
  ctx: ReduceContext,
): string | null {
  const refused = playWindowReason(state, intent.cardId, ctx);
  if (refused) return refused;
  const instance = state.cards[intent.cardId];
  if (!instance) return "That card is not in hand";
  const printed = printedOf(ctx.cards, instance.code);
  if (playsOntoHost(printed)) {
    if (!intent.hostId) return "Choose a host";
    const host = state.cards[intent.hostId];
    if (!playHosts(state, instance, ctx).includes(intent.hostId)) {
      if (host && !playerCardEffectCanChoose(printedOf(ctx.cards, host.code), state, host.id, printed, intent.cardId)) {
        return "Immune to player card effects";
      }
      if (host && attachBlocked(state, ctx, host.id, instance.code, state.activeSeat)) return "That card cannot have that attachment";
      return "That host is illegal";
    }
  }
  return (
    paymentReason(state, state.activeSeat, intent.cardId, printed, playCost(state, intent.cardId, state.activeSeat, ctx, intent.hostId ?? null), intent.payments, ctx) ??
    distinctHeroesReason(state, intent.cardId, intent.payments, ctx)
  );
}

// The hosts the engine accepts for this attachment card: the staging area or a seat's play area for a card that goes there (families/attachments/play.ts),
// else the cards it may attach to. One played from the discard pile by Stalwart goes onto that hero only (the permission is the hero's).
function playHosts(state: ScenarioState, instance: { id: string; code: string; zone: string }, ctx: ReduceContext): readonly string[] {
  // A card played from the deck by the PlayCard intent is the top card that Gandalf's permission plays (playableFromDeck).
  const targets = playPlaces(state, state.activeSeat, instance.code, ctx, { cardId: instance.id, deckPlay: instance.zone === "deck" });
  const grantOnly = instance.zone === "discard" && !discardPlay(ctx, instance.code).allowed;
  if (!grantOnly) return targets;
  const granted = discardGrantHosts(state, state.activeSeat);
  return targets.filter((id) => granted.includes(id));
}

export function attachmentTargets(state: ScenarioState, cardId: string | undefined, ctx: ReduceContext): readonly string[] {
  const instance = cardId ? state.cards[cardId] : undefined;
  if (!instance || !playsOntoHost(printedOf(ctx.cards, instance.code))) return [];
  return playHosts(state, instance, ctx);
}

function paymentReason(
  state: ScenarioState,
  seat: number,
  cardId: string,
  printed: PrintedCard,
  cost: number | null,
  payments: readonly { heroId: string; amount: number }[],
  ctx: ReduceContext,
): string | null {
  if (!printed.costX && (printed.cost == null || cost == null)) return "That card has no printed cost";
  let sum = 0;
  const spent = new Map<string, number>();
  for (const payment of payments) {
    if (!Number.isInteger(payment.amount) || payment.amount < 0) return "That payment is not a cost";
    sum += payment.amount;
    spent.set(payment.heroId, (spent.get(payment.heroId) ?? 0) + payment.amount);
  }
  for (const [heroId, amount] of spent) {
    const hero = state.cards[heroId];
    if (!hero || !payerOk(state, heroId, seat, cardId, ctx)) return "That hero cannot pay";
    if (!heroPays(state, heroId, printed.sphere, ctx, cardId)) return "Wrong sphere";
    if (hero.resources < amount) return "That hero does not have those resources";
  }
  if (sum === 0 && !hasResourceMatch(state, seat, printed.sphere, ctx, cardId)) return "No hero matches that card's sphere";
  // X is whatever the player pays.
  if (chosenX(state, cardId, ctx)) {
    const top = maxX(state, cardId, ctx);
    return top != null && sum > top ? `X cannot be more than ${top}` : null;
  }
  if (cost == null) return "That card has no printed cost";
  if (sum > cost) return "Overpay";
  // Characters exhausted as part of the cost pay the rest (ExhaustToReduce, families/costs/play.ts).
  // A Response that lowers its cost as it is played pays the rest (families/deck/play.ts).
  if (sum < cost - exhaustSlack(state, seat, cardId, ctx) - payingSlack(state, seat, cardId, ctx)) return "Underpay";
  return null;
}
