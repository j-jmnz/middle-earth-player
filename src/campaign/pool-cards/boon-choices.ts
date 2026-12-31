// Rules: ltp.campaign-pool, ltp.campaign-setup-checklist, mec109.setup (data/rules/entries.json). The boons of the Campaign Pool a
// player decides on at the Campaign Setup Checklist: a boon with a player card back "may be added to a player's deck" (ltp.campaign-pool),
// so each player may leave theirs out of this scenario; and a boon whose Setup attaches it to a hero ("Setup. Attach to a hero.", the
// Adaptations of The Oath) goes on a hero its player chooses (step 6), not on one the deal picks. Pure.
import type { Effect, Instruction } from "../../catalog/boundary.ts";
import { printedOf, type PrintedCard } from "../../rules/core/printed.ts";

import type { PoolCard } from "../log.ts";

/** A boon in the Campaign Pool that a seat may leave out of its deck this scenario. `key` is what the loadout's `leftOut` lists. */
export type OptionalBoon = { seat: number; code: string; key: string };

/** The key of a seat's boon in the loadout's `leftOut` list. */
export function boonKey(seat: number, code: string): string {
  return `${seat}:${code}`;
}

// Deadmen's Dike's Resolution once logged its two boons `afterHand`, which neither card prints (10166:B:1): a log written so is dealt as any boon of the pool.
const LOGGED_AFTER_HAND_IN_ERROR = new Set(["10157", "10167"]);

const isStrayMark = (card: PoolCard): boolean => card.afterHand === true && LOGGED_AFTER_HAND_IN_ERROR.has(card.code);

/** The pool as it is dealt: the two boons without the mark. */
export function withoutStrayAfterHand(pool: readonly PoolCard[]): PoolCard[] {
  return pool.map((card) => {
    if (!isStrayMark(card)) return card;
    const { afterHand: _stray, ...rest } = card;
    return rest;
  });
}

/** Whether a deal before BOON_DEAL_VERSION kept this boon out of its seat's search: the log marks it `afterHand` in error. */
export function wasMarkedInError(listed: readonly PoolCard[], code: string, seat: number, seatCount: number): boolean {
  return listed.some((card) => card.code === code && isStrayMark(card) && poolSeat(card, seatCount) === seat);
}

/**
 * Fits the stored answers of an older deal to a search as it now stands, for its Restart: a seat that was not asked then answers "skip", the answer of a
 * seat that is not asked now is dropped, and a card the search no longer offers reads as "skip". `before` and `now` are the cards offered then and now.
 */
export function fitOldAnswer(answers: string[], before: readonly string[], now: readonly string[]): void {
  const [next] = answers;
  if (now.length === 0) {
    if (before.length > 0) answers.shift();
  } else if (before.length === 0) answers.unshift("skip");
  else if (next != null && !now.includes(next) && before.includes(next)) answers[0] = "skip";
}

/** Whether the card has a Setup line of its own, which takes it out of the deck before the starting hand (mec109.setup). */
export function hasSetupLine(effects: readonly Effect[], code: string): boolean {
  return effects.some((effect) => effect.cardCode === code && effect.timing === "setup");
}

// The seat a pool card is dealt to: the seat it was recorded for, or the last seat when the game has fewer.
export function poolSeat(card: PoolCard, seatCount: number): number {
  return Math.min(card.seat ?? 0, seatCount - 1);
}

// A boon with a player card back that is not on a hero: "Boons with a player card back may be added to a player's deck" (ltp.campaign-pool).
// A burden must be added, and a Permanent card recorded on a hero must be attached to it, so neither is optional.
function isOptionalBoon(card: PoolCard, cards: ReadonlyMap<string, PrintedCard>): boolean {
  return card.attachedTo == null && card.back === "player" && printedOf(cards, card.code).campaignKind === "boon";
}

/** The pool's boons each seat may leave out, once per seat and code, in seat order and then pool order; none of the codes the campaign card's Setup removes from the pool (`removed`). */
export function optionalBoons(pool: readonly PoolCard[], seatCount: number, cards: ReadonlyMap<string, PrintedCard>, removed: ReadonlySet<string> = new Set()): OptionalBoon[] {
  const out: OptionalBoon[] = [];
  for (let seat = 0; seat < seatCount; seat += 1) {
    for (const card of pool) {
      if (poolSeat(card, seatCount) !== seat || !isOptionalBoon(card, cards) || removed.has(card.code)) continue;
      const key = boonKey(seat, card.code);
      if (!out.some((item) => item.key === key)) out.push({ seat, code: card.code, key });
    }
  }
  return out;
}

/** The pool cards the players left out of their decks this scenario: the optional boons whose seat and code `leftOut` names. */
export function leftOutCards(pool: readonly PoolCard[], seatCount: number, cards: ReadonlyMap<string, PrintedCard>, leftOut: readonly string[]): Set<PoolCard> {
  const keys = new Set(leftOut);
  return new Set(pool.filter((card) => isOptionalBoon(card, cards) && keys.has(boonKey(poolSeat(card, seatCount), card.code))));
}

// The hero a card's Setup attaches it to: "Setup. Attach to a hero." (`to` a hero, with a trait at most). Null for any other Setup.
type HeroHost = Extract<Extract<Instruction, { verb: "AttachSelf" }>["to"], { kind: "hero" }>;
function setupHost(effects: readonly Effect[], code: string): HeroHost | null {
  for (const effect of effects) {
    if (effect.cardCode !== code || effect.timing !== "setup") continue;
    // Only a Setup that is the attach alone: attaching at the start runs no other line (Cunning's "Add 2 resources", 10161:A:2, stays the Setup search's).
    const [only, ...more] = effect.instructions;
    if (more.length === 0 && only?.verb === "AttachSelf" && only.to.kind === "hero" && only.to.control == null) return only.to;
  }
  return null;
}

type HostAsk = {
  seats: readonly { heroes: string[]; attachments: { host: string; code: string }[] }[];
  // The pool cards to deal this way: those not on a hero, not already dealt by the campaign card's Setup and not left out.
  pool: readonly PoolCard[];
  effects: readonly Effect[];
  cards: ReadonlyMap<string, PrintedCard>;
  name: (code: string) => string;
  // The next answer for the seat among `legal`, or null when it must be asked (the checklist's takeAnswer).
  take: (legal: readonly string[], seat: number, note: string) => string | null;
};

/**
 * Step 6 for the pool's player cards with "Setup. Attach to a hero." (mec109.setup: the player searches their deck for the card and
 * follows its instructions): each one goes on a hero its seat chooses, answered as `<code>><hero>`, as The Oath's own Adaptation
 * choice is (41050:A:2). The card is attached at the start, so step 7 does not shuffle it in. Returns what was done.
 */
export function attachPoolSetupCards(ask: HostAsk): string[] {
  const did: string[] = [];
  const seatCount = ask.seats.length;
  for (const card of ask.pool) {
    // A Permanent card goes on the hero the log records (step 5), never on one asked for here.
    if (card.back !== "player" || printedOf(ask.cards, card.code).keywords.permanent) continue;
    const to = setupHost(ask.effects, card.code);
    const seat = ask.seats[poolSeat(card, seatCount)];
    if (!to || !seat || ask.seats.some((item) => item.attachments.some((attached) => attached.code === card.code))) continue;
    const heroes = seat.heroes.filter((hero) => to.trait == null || printedOf(ask.cards, hero).traits.includes(to.trait));
    if (heroes.length === 0) continue;
    const index = poolSeat(card, seatCount);
    const answer = ask.take(heroes.map((hero) => `${card.code}>${hero}`), index, `${ask.name(card.code)} is in the Campaign Pool. Its Setup attaches it to a hero: choose the hero.`);
    if (answer == null) return did;
    const host = answer.split(">")[1] ?? "";
    seat.attachments.push({ host, code: card.code });
    did.push(`Seat ${index + 1} attaches ${ask.name(card.code)} to ${ask.name(host)}.`);
  }
  return did;
}
