// Rules: rr.restricted, rr.resource-match, trg.secrecy, rr.attachment-cards, rr.ownership-and-control (data/rules/entries.json).
import type { Instruction, PickSpec } from "../../catalog/boundary.ts";

import { resolveAmount } from "../interpret/amounts.ts";
import { effectsOf } from "../windows/listen.ts";
import { costIncrease, costReduction } from "./cost-rules.ts";
import { ruleCause } from "../core/cause.ts";
import { characters } from "../combat/combat.ts";
import { hasTrait, holds } from "../interpret/conditions.ts";
import { pushEffectFrame } from "../interpret/effect-frames.ts";
import { entersBlank } from "../families/attachments/entering.ts";
import { widenedPair, widenTrait, widenSpec } from "../families/alliance/widen.ts";
import { giftedHosts, withoutTraitsAndIcons } from "../families/fellsummer/gifts.ts";
import { holdsCopy, playIntoRule } from "../families/attachments/play.ts";
import { activeOf } from "../families/breaking/areas.ts";
import { questHosts } from "../families/attachments/quest.ts";
import { seatThreat } from "../families/play/hooks.ts";
import { secrecyLevel } from "../families/player-objectives/secrecy.ts";
import { fixedX, grantedSecrecy } from "../families/misc/cost.ts";
import type { EngineStep } from "../core/intents.ts";
import type { ReduceContext } from "../interpret/interpret.ts";
import { playerCardEffectCanChoose } from "../core/keywords.ts";
import { isCharacterType, printedOf, scenarioOwned, type Sphere } from "../core/printed.ts";
import { attachBlocked, restrictedLoad } from "../interpret/restrictions.ts";
import type { ScenarioState } from "../core/state.ts";
import { flagged, heldAmount, livingSeats, updateCard } from "../core/state.ts";
import { attachTo, moveCard } from "../core/zones.ts";
import { matchesPick, pickCandidates } from "../interpret/pick.ts";
import { distinctRule, iconLost, playingIcons, spheresOf } from "../families/costs/pay.ts";
import { deckPlayIcons } from "./deck-play.ts";

type AttachRule = Extract<Instruction, { verb: "AttachesTo" }>;
// `cardId`: the card in hand being played, so a Trait word of its "Attach to" line that The Last Alliance widened is read widened (families/alliance/widen.ts),
// and a host counts the icons it has for that play (playIcons). `deckPlay`: the card is played from the top of the deck by Gandalf's permission (deck-play.ts).
// `moving`: the card is already in play and goes to another host, so its "Attach to" line is not asked about again as it enters (ruling 2.35).
type HostOptions = { byEffect?: boolean; anySeat?: boolean; cardId?: string; deckPlay?: boolean; moving?: boolean };

// The "Attach to ..." line of an attachment, as its constant record. A card with no record may go on any character.
export function attachRule(ctx: ReduceContext, code: string): AttachRule | undefined {
  for (const effect of effectsOf(ctx, code)) {
    if (effect.timing !== "constant") continue;
    for (const instruction of effect.instructions) if (instruction.verb === "AttachesTo") return instruction;
  }
  return undefined;
}

// The cards an attachment with this code may be attached to. A card with an "Attach to" record may go on a card of any
// seat; one without goes on a character of any seat, or only of the playing seat when `options.anySeat` is false (the asking effect says `control: "you"`). `options.byEffect`: an effect attaches a card already in play or set aside
// (Reattach, an "attach to" pick), which a bar on playing attachment cards does not reach.
export function attachmentHostIds(state: ScenarioState, seat: number, code: string, ctx: ReduceContext, options: HostOptions = {}): string[] {
  const strict = hostsPassing(state, seat, code, ctx, options, false);
  // A card played or put into play may also go where a contract lets its player ignore Traits and resource icons (families/fellsummer/gifts.ts); an effect that attaches one does not.
  return options.byEffect === true ? strict : giftedHosts(state, seat, ctx, strict, () => hostsPassing(state, seat, code, ctx, options, true));
}

/** The hosts of an attachment card that fail at most on Traits and printed resource icons (families/fellsummer/gifts.ts): `attachmentHostIds` with those two asks left out. */
export function relaxedHostIds(state: ScenarioState, seat: number, code: string, ctx: ReduceContext, options: HostOptions = {}): string[] {
  return hostsPassing(state, seat, code, ctx, options, true);
}

// A Trait word of an "Attach to" line, read as the card in hand's mark says (The Last Alliance).
function widenedWord(state: ScenarioState, trait: string, cardId: string | undefined): string {
  const pair = widenedPair(state, cardId);
  return pair ? widenTrait(trait, pair) : trait;
}

function hostsPassing(state: ScenarioState, seat: number, code: string, ctx: ReduceContext, options: HostOptions, relax: boolean): string[] {
  // A card played unattached or onto a threat dial goes on no card (families/attachments/play.ts).
  if (playIntoRule(ctx, code)) return [];
  if (options.moving !== true && entersBlank(state, code, ctx)) return [];
  const rule = attachRule(ctx, code);
  // "Limit 1 per player": the seat that owns or controls a copy in play takes no other.
  if (rule?.limitPerPlayer && holdsCopy(state, seat, code)) return [];
  const named = rule?.host ?? { kind: "character" as const };
  const candidates: string[] = [];
  if (rule?.hosts) {
    // Any of the filters, from the playing seat's side; a filter that says `control: "you"` keeps the seat's own cards.
    for (const filter of rule.hosts) {
      const spec = widenSpec(state, relax ? withoutTraitsAndIcons(filter) : filter, options.cardId);
      const found = [...pickCandidates(state, spec, seat, [], null, ctx), ...(relax ? [] : playIconHosts(state, seat, spec, ctx, options))];
      candidates.push(...found.filter((id) => !candidates.includes(id)));
    }
  } else if (!rule) {
    // A character of any seat may take the card: "A player has the option to play attachments by attaching them to another player's character" (rr.attachment-cards). `options.anySeat` false is an effect whose own filter keeps the host with the actor (`control: "you"`).
    for (const index of options.anySeat === false ? [seat] : livingSeats(state)) candidates.push(...characters(state, index, ctx.cards));
  } else if (named.kind === "activeLocation") {
    // The playing seat's own active location once stages are separate (families/breaking/areas.ts).
    const active = activeOf(state, seat);
    if (active) candidates.push(active);
  } else if (named.kind === "quest") {
    candidates.push(...questHosts(state, seat, ctx));
  } else {
    for (const index of livingSeats(state)) {
      if (named.kind === "hero" || named.kind === "ringBearer") candidates.push(...(state.seats[index]?.heroes ?? []));
      else candidates.push(...characters(state, index, ctx.cards));
    }
  }
  // "Players cannot play attachment cards on Troll enemies" (131033:A:1): the play of an attachment card, not an effect that attaches one.
  const barredPlay = options.byEffect !== true && printedOf(ctx.cards, code).type === "attachment";
  return candidates.filter((id) => {
    const host = state.cards[id];
    if (barredPlay && flagged(state, id, "noAttachmentPlays")) return false;
    if (!host || !playerCardEffectCanChoose(printedOf(ctx.cards, host.code), state, id, printedOf(ctx.cards, code), options.cardId ?? seat)) return false;
    if (attachBlocked(state, ctx, id, code, seat)) return false;
    if (!rule) return true;
    if (rule.limitPerHost && host.attachments.some((other) => state.cards[other]?.code === code)) return false;
    if (rule.hosts) return true;
    if (!relax && named.kind === "ringBearer" && !hasTrait(state, id, "Ring-bearer", ctx)) return false;
    if (!relax && named.trait && !hasTrait(state, id, widenedWord(state, named.trait, options.cardId), ctx)) return false;
    if (named.name && printedOf(ctx.cards, host.code).name !== named.name) return false;
    if (!relax && named.sphere && !hostSpheres(state, id, printedOf(ctx.cards, host.code).sphere, ctx, options).includes(named.sphere)) return false;
    return true;
  });
}

// The printed icons a host is considered to have while the card in hand is played onto it: Bard son of Brand has them while an Item attachment is
// played (18002:A:1), Gandalf while a card is played this way from the top of the deck (142002:A:1), not by another effect that plays from the deck.
// They last until the card is fully played (ruling 3.215, part 1: "Gandalf's added icons disappear after you have fully resolved playing the top card
// of your deck"), so an "Attach to a <sphere> character" line reads them. An effect that attaches a card plays none. A lost icon stays lost (iconLost).
function playIcons(state: ScenarioState, id: string, ctx: ReduceContext, options: HostOptions): Sphere[] {
  if (options.byEffect === true || options.cardId == null) return [];
  const deck = options.deckPlay === true ? deckPlayIcons(state, id, options.cardId, ctx) : [];
  return [...playingIcons(state, id, options.cardId, ctx), ...deck].filter((sphere) => !iconLost(state, id, sphere));
}

// The spheres a host counts as for an "Attach to a <sphere> character" line: its own and those it has for this play.
function hostSpheres(state: ScenarioState, id: string, printed: Sphere | null, ctx: ReduceContext, options: HostOptions): Sphere[] {
  return [...spheresOf(state, id, printed, ctx), ...playIcons(state, id, ctx, options)];
}

// The cards a host filter with a sphere misses that match it with the icons they have for this play ("Attach to a Tactics or Warrior character").
function playIconHosts(state: ScenarioState, seat: number, spec: PickSpec, ctx: ReduceContext, options: HostOptions): string[] {
  const wanted = spec.spheres ?? (spec.sphere ? [spec.sphere] : []);
  if (wanted.length === 0) return [];
  const { sphere: _sphere, spheres: _spheres, ...rest } = spec;
  return pickCandidates(state, rest, seat, [], null, ctx).filter((id) => playIcons(state, id, ctx, options).some((icon) => wanted.includes(icon)));
}

// "When an attachment enters play attached to a character under another player's control, that player gains control of the
// attachment" (rr.attachment-cards): a player card that has just attached to another seat's hero or ally moves to that seat's play
// area, still attached, and keeps the seat that brought it as its owner, so it goes back to that seat's discard pile when it leaves
// play (rr.ownership-and-control).
export function hostTakesControl(state: ScenarioState, id: string, ctx: ReduceContext): ScenarioState {
  const card = state.cards[id];
  const host = card?.host ? state.cards[card.host] : undefined;
  if (!card || !host || card.zone !== "play" || card.controller == null || host.controller == null || host.controller === card.controller) return state;
  if (host.zone !== "heroes" && host.zone !== "play") return state;
  if (!isCharacterType(printedOf(ctx.cards, host.code))) return state;
  // The scenario's card never gets a player as owner (families/play/control.ts, giveControl).
  const owner = scenarioOwned(printedOf(ctx.cards, card.code)) ? undefined : (card.owner ?? card.controller);
  const moved = attachTo(moveCard(state, id, { zone: "play", seat: host.controller }), id, host.id);
  return updateCard(moved, id, { owner: owner === host.controller ? undefined : owner });
}

// What a card costs to play from the hand: its printed cost less each ReduceCost record whose condition holds, Secrecy, the
// seat's discounts and the constants of its cards in play (cost-rules.ts). `hostId` is where an attachment goes.
export function playCost(state: ScenarioState, cardId: string, seat: number, ctx: ReduceContext, hostId?: string | null): number | null {
  const instance = state.cards[cardId];
  if (!instance) return null;
  const printed = printedOf(ctx.cards, instance.code);
  // A cost of X that a record fixes ("X is the number of players in the game") is that number (families/misc/cost.ts).
  const base = printed.cost ?? fixedX(state, cardId, ctx);
  if (base == null) return null;
  let cost = base;
  const scope = { actor: seat, sourceId: cardId, returned: 0 };
  // Secrecy X: X less while the player's threat is 20 or less, and the Secrecy a card in play grants this card.
  if (printed.keywords.secrecy != null && state.seats[seat] && seatThreat(state, seat) <= secrecyLevel(state, seat)) cost -= printed.keywords.secrecy;
  cost -= grantedSecrecy(state, cardId, seat, ctx);
  for (const effect of effectsOf(ctx, instance.code)) {
    if (effect.timing !== "constant") continue;
    for (const instruction of effect.instructions) {
      if (instruction.verb !== "ReduceCost") continue;
      if (instruction.when && !holds(state, instruction.when, scope, ctx)) continue;
      // "Reduce the cost to play Herugrim on Théoden by 1": only onto a host that matches.
      if (instruction.host && (hostId == null || !matchesPick(state, hostId, instruction.host, { seat, sourceId: cardId, counting: true }, ctx))) continue;
      cost -= resolveAmount(state, instruction.amount, { actor: seat, sourceId: cardId }, ctx);
    }
  }
  const reduced = costReduction(state, cardId, seat, ctx, hostId);
  if (reduced.amount > 0) cost = Math.max(Math.min(cost, reduced.min), cost - reduced.amount);
  // A constant of a card in play makes it cost more (IncreaseCost, rr.modifiers: not below 0).
  // "You must use resources from 3 different heroes' pools": no reduction takes it below 1 from each of them (ruling 3.115).
  return Math.max(distinctRule(state, cardId, ctx)?.min ?? 0, cost + costIncrease(state, cardId, seat, ctx));
}

// How many Restricted attachments a character can hold: 2, and more when a card says it can have additional ones (rr.restricted).
export function restrictedLimit(state: ScenarioState, hostId: string): number {
  return 2 + Math.max(0, heldAmount(state, hostId, "extraRestricted"));
}

// A character cannot have more than 2 restricted attachments (more when a card says it can have additional ones). When one
// too many arrives, its controller chooses one of the restricted attachments and it moves at once to its owner's discard
// pile (rr.restricted).
export function enforceRestricted(state: ScenarioState, hostId: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (restrictedLoad(state, hostId, ctx) <= restrictedLimit(state, hostId)) return state;
  const host = state.cards[hostId];
  const actor = host?.controller ?? state.activeSeat;
  return pushEffectFrame(
    { ...state, window: null },
    {
      frame: "ResolveEffect",
      sourceId: hostId,
      actor,
      peril: false,
      effectId: "rr.restricted",
      instructions: [{ verb: "DiscardRestricted" }],
      cancel: null,
      blockCancel: null,
      cause: ruleCause("rr.restricted"),
      ...(state.window ? { resume: { window: state.window, seat: state.activeSeat } } : {}),
    },
    steps,
  );
}
