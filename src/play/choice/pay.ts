// Rules: rr.resource-match, rr.resources, rr.cancel, mec109.archery (data/rules/entries.json).
//
// Choosing which pools pay a cost, and how a fixed total is split (archery). The engine computed the total; the player
// only names where it comes from or goes, one token at a time, and the sheet confirms only when the shares sum to it.
// The reducer still checks every payment (validatePayments) and refuses a wrong one with a reason.
import type { Effect } from "../../catalog/boundary.ts";
import { costOfKind } from "../../catalog/costs.ts";
import { playCost } from "../../rules/player/attach.ts";
import type { Payment } from "../../rules/core/intents.ts";
import type { ReduceContext } from "../../rules/interpret/interpret.ts";
import { allyPools, distinctRule } from "../../rules/families/costs/pay.ts";
import { openPools } from "../../rules/families/misc/guards.ts";
import { exhaustSlack } from "../../rules/families/costs/play.ts";
import { payingSlack } from "../../rules/families/deck/play.ts";
import { chosenX, maxX } from "../../rules/families/misc/cost.ts";
import { resourcesLocked } from "../../rules/families/pelargir/spending.ts";
import { heroPays } from "../../rules/player/payments.ts";
import { printedOf, type Sphere } from "../../rules/core/printed.ts";
import type { CardInstance, ScenarioState } from "../../rules/core/state.ts";
import { costPayer, costSphere, owedAmount } from "../../rules/player/usage.ts";
import { topFrame } from "../../rules/windows/windows.ts";
import { effectById } from "../../rules/windows/listen.ts";
import { step } from "./sheet-parts.ts";
import { TIMING_WORDS, type DistributeSheet, type SheetNames, type TriggerOption, type TriggerSheet } from "./sheet-types.ts";

export type Share = { id: string; amount: number };

// What a pay sheet asks: the pools that may pay, what each holds, and the total. `exact` is false for an X cost, where the
// amount paid is X.
export type PayRequest = {
  seat: number;
  cardId: string;
  total: number;
  exact: boolean;
  // The most an X cost may take in all (MaxX), which the sheet stops at.
  cap?: number;
  pools: readonly { heroId: string; max: number }[];
  // The card's own rule on how many different pools pay (PayDistinctHeroes), which the first guess follows.
  distinct?: { min?: number; max?: number };
};

function poolsFor(state: ScenarioState, ctx: ReduceContext, seat: number, sphere: Sphere | null, forCard?: string): { heroId: string; max: number }[] {
  const pools: { heroId: string; max: number }[] = [];
  // An ally whose own pool pays for the card (Radagast for Creature cards) is a pool beside the heroes.
  for (const heroId of [...(state.seats[seat]?.heroes ?? []), ...allyPools(state, seat, forCard, ctx), ...openPools(state, seat, forCard, ctx)]) {
    const hero = state.cards[heroId];
    if (!hero || hero.resources <= 0) continue;
    if (!heroPays(state, heroId, sphere, ctx, forCard)) continue;
    // A hero whose resources cannot be spent (Orc Vanguard, 05058:A:1) offers no pool: the engine refuses a payment from it.
    if (resourcesLocked(state, heroId)) continue;
    pools.push({ heroId, max: hero.resources });
  }
  return pools;
}

/** The pay request for playing a card from the hand (or the top of the deck), or null when it costs nothing to name. */
export function playRequest(state: ScenarioState, ctx: ReduceContext, cardId: string, hostId: string | null = null): PayRequest | null {
  const seat = state.activeSeat;
  const instance = state.cards[cardId];
  if (!instance) return null;
  const printed = printedOf(ctx.cards, instance.code);
  const cost = playCost(state, cardId, seat, ctx, hostId) ?? 0;
  const pools = poolsFor(state, ctx, seat, printed.sphere, cardId);
  const chosen = chosenX(state, cardId, ctx);
  if (!chosen && cost === 0) return null;
  // A cost that characters exhausted may pay in part (ExhaustToReduce) need not be met in resources: what is left unpaid is
  // paid by exhausting them, and the reducer checks there are enough.
  const distinct = distinctRule(state, cardId, ctx);
  // So may one a Response lowers as the card is played (Erebor Guard, families/deck/play.ts).
  const cap = chosen ? maxX(state, cardId, ctx) : null;
  return { seat, cardId, total: cost, exact: !chosen && exhaustSlack(state, seat, cardId, ctx) === 0 && payingSlack(state, seat, cardId, ctx) === 0, pools, ...(distinct ? { distinct } : {}), ...(cap != null ? { cap } : {}) };
}

/** The pay request for an Action or Response with a resource cost, or null when its cost takes no resources. */
export function triggerRequest(state: ScenarioState, ctx: ReduceContext, cardId: string, effect: Effect): PayRequest | null {
  const seat = state.activeSeat;
  const instance = state.cards[cardId];
  if (!instance) return null;
  const printed = printedOf(ctx.cards, instance.code);
  if (costOfKind(effect, "playEvent")) {
    const cost = playCost(state, cardId, seat, ctx) ?? 0;
    const chosen = chosenX(state, cardId, ctx);
    if (!chosen && cost === 0) return null;
    const distinct = distinctRule(state, cardId, ctx);
    return { seat, cardId, total: cost, exact: !chosen, pools: poolsFor(state, ctx, seat, printed.sphere, cardId), ...(distinct ? { distinct } : {}) };
  }
  const resources = costOfKind(effect, "resources");
  if (!resources) return null;
  // A cost paid from one card's own pool ("Pay 1 resource from ~'s pool") offers that pool only.
  const payer = costPayer(state, resources, instance);
  if (payer === null) return null;
  if (payer !== undefined) {
    const held = state.cards[payer]?.resources ?? 0;
    return { seat, cardId, total: owedAmount(state, cardId, resources.amount), exact: true, pools: held > 0 ? [{ heroId: payer, max: held }] : [] };
  }
  // A pool the effect pays back into comes last, so the first guess does not pay a card's resource into its own pool (Bifur,
  // 03002:A:1: "Pay 1 resource from a hero's resource pool to add 1 resource to Bifur's resource pool"). It may still be tapped.
  const into = payees(effect, instance);
  const pools = poolsFor(state, ctx, seat, costSphere(resources, instance, ctx));
  return { seat, cardId, total: owedAmount(state, cardId, resources.amount), exact: true, pools: [...pools.filter((pool) => !into.has(pool.heroId)), ...pools.filter((pool) => into.has(pool.heroId))] };
}

// The cards whose pools the effect adds resources to: its source (`to: self`) or the source's host (`to: host`).
function payees(effect: Effect, source: CardInstance): Set<string> {
  const into = new Set<string>();
  for (const instruction of effect.instructions) {
    if (instruction.verb !== "AddResources") continue;
    if (instruction.to === "self") into.add(source.id);
    if (instruction.to === "host" && source.host) into.add(source.host);
  }
  return into;
}

/** A first guess the player can change: the pools in seat order, each giving what it holds until the total is met. */
export function firstShares(request: Pick<PayRequest, "total" | "exact" | "pools" | "distinct">): Share[] {
  const total = request.exact ? request.total : 0;
  // "Paid from a single hero's resource pool": the first pool that holds it all; with none, no split is legal and the guess is empty.
  if (request.distinct?.max === 1 && total > 0) {
    const single = request.pools.find((pool) => pool.max >= total);
    return single ? [{ id: single.heroId, amount: total }] : [];
  }
  // "From 3 different heroes' pools": one from each of the first pools before any pool gives more.
  const given = new Map<string, number>();
  let left = total;
  for (const pool of request.pools.slice(0, Math.min(request.distinct?.min ?? 0, total))) {
    given.set(pool.heroId, 1);
    left -= 1;
  }
  for (const pool of request.pools) {
    if (left <= 0) break;
    const more = Math.min(left, pool.max - (given.get(pool.heroId) ?? 0));
    if (more <= 0) continue;
    given.set(pool.heroId, (given.get(pool.heroId) ?? 0) + more);
    left -= more;
  }
  return request.pools.filter((pool) => given.has(pool.heroId)).map((pool) => ({ id: pool.heroId, amount: given.get(pool.heroId) ?? 0 }));
}

export function shareSum(shares: readonly Share[]): number {
  return shares.reduce((sum, share) => sum + share.amount, 0);
}

export function shareOf(shares: readonly Share[], id: string): number {
  return shares.find((share) => share.id === id)?.amount ?? 0;
}

/**
 * One tap on a recipient: it takes one more, up to its cap and, for a fixed total, while the total is not met; at its cap
 * (or when the total is met) it goes back to none. No number is typed.
 */
export function tapShare(shares: readonly Share[], id: string, cap: number, total: number | null): Share[] {
  const current = shareOf(shares, id);
  const full = total != null && shareSum(shares) >= total;
  const next = current >= cap || full ? 0 : current + 1;
  const rest = shares.filter((share) => share.id !== id);
  return next > 0 ? [...rest, { id, amount: next }] : rest;
}

/** The total the shares may not pass: the fixed total, or the top of an X cost (MaxX); null when there is none. */
export function shareLimit(sheet: Pick<DistributeSheet, "exact" | "total" | "cap">): number | null {
  return sheet.exact ? sheet.total : (sheet.cap ?? null);
}

/** True when the shares may be confirmed: the exact total for a fixed cost or split, any amount for an X cost. */
export function sharesReady(shares: readonly Share[], total: number, exact: boolean): boolean {
  return exact ? shareSum(shares) === total : true;
}

export function toPayments(shares: readonly Share[]): Payment[] {
  return shares.filter((share) => share.amount > 0).map((share) => ({ heroId: share.id, amount: share.amount }));
}

/**
 * The pay request for a paid cancel (rr.cancel): the first player pays the amount the effect record names, from the heroes
 * that may pay its sphere, granted icons included. The same check the reducer makes (validatePayments, seat firstPlayer).
 */
export function cancelRequest(state: ScenarioState, ctx: ReduceContext, cardId: string): PayRequest | null {
  const data = topFrame(state)?.data;
  if (data?.kind !== "effect" || !data.cancel) return null;
  const seat = state.firstPlayer;
  return { seat, cardId, total: data.cancel.amount, exact: true, pools: poolsFor(state, ctx, seat, data.cancel.sphere) };
}

// The sheet of a paid cancel: an encounter card's own effect the first player may cancel by spending resources ("The first player may spend 1 Fellowship
// resource to cancel this effect", Gildor Inglorion, 141077:A:2; the Baggins Shadow effects of We Must Away, Ere Break of Day, 131051:A:2 and 131054:A:2). The
// cancel is the one filled button and says what it costs; Pass says that the effect resolves, so the choice cannot read as "use the Forced effect". The words
// say "prevent", not "cancel": the pay step's Cancel button only closes the step, and the two must not read alike (user request, 2026-11-30).
const SPHERE_WORDS: Readonly<Record<string, string>> = { leadership: "Leadership", tactics: "Tactics", spirit: "Spirit", lore: "Lore", fellowship: "Fellowship", baggins: "Baggins" };

/** "1 Fellowship resource", "2 Baggins resources", "1 resource" for a cost any pool pays. */
export function cancelCost(amount: number, sphere: string | null): string {
  const word = sphere ? SPHERE_WORDS[sphere] : undefined;
  return `${amount} ${word ? `${word} ` : ""}resource${amount === 1 ? "" : "s"}`;
}

// The step the effect resolves in: a Forced effect at the end of the round has no framework step of its own to name.
function stepOf(game: ScenarioState, effect: Effect | undefined): string {
  return effect?.trigger === "endOfRound" ? "End of round" : step(game);
}

/** The cancel offer: the card's row is the cancel itself, picked, with its cost on the button's line; Pass lets the effect resolve. */
export function cancelSheet(game: ScenarioState, ctx: ReduceContext, options: readonly TriggerOption[], names: SheetNames): TriggerSheet {
  const frame = topFrame(game);
  const data = frame?.data;
  const effect = data?.kind === "effect" ? effectById(ctx, data.effectId) : undefined;
  const cost = data?.kind === "effect" && data.cancel ? cancelCost(data.cancel.amount, data.cancel.sphere) : "resources";
  const timing = effect ? TIMING_WORDS[effect.timing] : "";
  const header = effect ? TIMING_WORDS[effect.timing] : "Forced";
  const rows = options.map((item): TriggerOption => ({ ...item, label: `Prevent it: spend ${cost}`, timing: header, cancels: true }));
  const about = frame?.cardId ?? null;
  return {
    kind: "trigger",
    key: `cancelOffer:${frame?.id ?? ""}:${rows.length}`,
    step: stepOf(game, effect),
    title: about ? names.card(about) : header,
    sourceId: about,
    timing: header,
    note: `Spend ${cost} to prevent this ${timing} effect. If you pass, it resolves.`,
    hide: null,
    options: rows,
    pass: "Let it resolve",
    passCaution: "Tap again: the effect resolves",
    ...(rows.length === 1 && rows[0] ? { preselect: rows[0].id } : {}),
  };
}

// A lone Response starts picked (docs/design-system-table.md, Two taps; rr.response).
/**
 * The `preselect` of a Response sheet: the one option's id when it is the only one, has no cost, and no other Response of the seat
 * waits for a cost (`offers` holds those too), else nothing.
 */
export function lonePreselect(options: readonly TriggerOption[], offers: readonly { cardId: string; effectId: string; seat: number }[], seat: number): { preselect: string } | Record<string, never> {
  const [only] = options;
  const waiting = offers.some((offer) => offer.seat === seat && !options.some((item) => item.cardId === offer.cardId && item.effectId === offer.effectId));
  return options.length === 1 && only && !only.pay && !waiting ? { preselect: only.id } : {};
}
