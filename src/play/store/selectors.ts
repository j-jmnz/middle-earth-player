// The slices of the reducer's state the table draws. A selector returns the same object as long as the cards it reads are
// the same objects, so a Zustand subscriber of one zone does not render when another zone changes: a threat change leaves
// the hand slice alone (docs/architecture.md, State). The reducer keeps the references of the zones it did not touch;
// these selectors only keep that property through the join of ids and instances.
import { heldCharactersUnder } from "../readouts/haradrim/captured.ts";
import { boonIds } from "../readouts/standalone-scenarios/hobbit.ts";
import { guardedUnder, stagedHeroIds } from "../readouts/haradrim/staged.ts";
import { live as erelas, lootUnder as erelasLoot } from "../readouts/eorl/erelas.ts";
import { underAlleyway } from "../readouts/haradrim/umbar.ts";
import { BLACK_GATE } from "../../rules/families/harad/under.ts";
import { live as stewardsFear, stackUnder } from "../readouts/against-the-shadow/stewards-fear.ts";
import { homeSeat } from "../words/seat.ts";
import { isReanimatedCode } from "../../rules/core/printed.ts";
import type { ReduceContext } from "../../rules/engine/reduce.ts";
import { flagged, hostsCaptives, inPlay, type CardInstance, type ScenarioState } from "../../rules/core/state.ts";
import { cardsUnder, shadowCards } from "../../rules/core/zones.ts";
import { lookedIds } from "../../rules/families/sea/sailing.ts";
import { captivesOf, captivesUnder } from "../../rules/families/captives/values.ts";
import { captiveUnder } from "../../rules/families/south/captive.ts";
import { capturedByHost } from "../../rules/families/captured/pile.ts";
import { grappledWith } from "../../rules/families/grapple/values.ts";
import { lootUnder } from "../../rules/families/sidequests/loot.ts";
import { prisonersOfSeat } from "../../rules/families/prisoner/index.ts";
import { declaredDefenders } from "../../rules/families/defense/defenders.ts";
import { activeOf, areaOf, isSeparate, parkedStage, sharedStaging, stageOf, stagingOf } from "../../rules/families/breaking/areas.ts";

import { tokenSeat } from "./first-player.ts";
import { threatRows } from "./foresight.ts";
import { isDiscardPile, opensList, pileIds, PILE_WORDS, PILES, SECOND_PILES, secondPilesOf, type BasePileId, type PileId, type SecondPileId, type VictoryPileId } from "./pile-ids.ts";
import { areaGroup, areaRoleOf, type AreaRole } from "./stormcaller-table.ts";

export type ZoneId = "questStage" | "staging" | "activeLocation" | "secondActiveLocation" | "engaged" | "play" | "hand";

export const TABLE_ZONES: readonly ZoneId[] = ["questStage", "staging", "activeLocation", "secondActiveLocation", "engaged", "play", "hand"];

// The piles, by name, live in pile-ids.ts and are read through here.
export { isDiscardPile, opensList, pileIds, PILE_WORDS, PILES, SECOND_PILES, secondPilesOf, type BasePileId, type PileId, type SecondPileId, type VictoryPileId };

// How characters fight an engaged enemy in the attack in progress: defending it, hit by it undefended, or attacking it.
export type FightKind = "defense" | "undefended" | "attack";

// One card on the table and the cards attached to it, in the order they were attached, then each shadow card dealt to it
// (the first one first; a Ringwraith can carry an additional one, 141069:A:2). An engaged enemy in an attack also carries
// the characters fighting it (`paired`) and how (`fight`): the defender, the hero an undefended attack hits, or the
// attackers.
// `kind` and `ship` are what the table knows of the card's printing when it is given the facts (ZoneFacts): the fold order of staging reads the kind, and the
// play area stands ships first (0 the Dream-chaser, 1 any other ship-objective). `area` is the card's place in the Stormcaller's area (stormcaller-table.ts): its group heads staging.
export type ZoneEntry = { card: CardInstance; attached: readonly CardInstance[]; stacked?: readonly string[]; paired: readonly CardInstance[]; fight: FightKind | null; kind?: "enemy" | "location" | "other"; ship?: 0 | 1; area?: AreaRole };

/** What the zone selectors read of a card's printing: its type, and its place among the ships (null for a card that is no ship). Absent: nothing is known. */
export type ZoneFacts = { typeOf: (code: string) => string | null; shipRank: (code: string) => 0 | 1 | null; pointsOf?: (game: ScenarioState, cardId: string) => number };
export type ZoneView = { zone: ZoneId; seat: number; entries: readonly ZoneEntry[] };

/** A card whose face the table hides: facedown, except the prisoner, whose owner knows the card and may still open it (01123:B:1). */
export function hidesFace(card: Pick<CardInstance, "face" | "prisoner" | "zone" | "host"> | undefined): boolean {
  return card?.face === "down" && !isPrisoner(card);
}

/** A facedown Reanimated Dead (The Dread Realm): its owner knows the card, and a tap or a hold opens a preview that says what it is without naming or showing the face (realm-preview.ts). */
export function isDead(card: Pick<CardInstance, "code"> | undefined): boolean {
  return card != null && isReanimatedCode(card.code);
}

/** The hero that is the prisoner: facedown in the captive zone under no card (the cards held with it are not). */
export function isPrisoner(card: Pick<CardInstance, "prisoner" | "zone" | "host">): boolean {
  return card.prisoner === true && card.zone === "captive" && card.host == null;
}

/** Whether a staging card with more than one card under it shows one counted peek (layout.ts, `stacks`): a sea game (a grappled arm, Black Key) a game with the Harad deck (the enemies under The Black Gate, 144027:A:2) and Escape from Mount Gram (the captured cards under a host, up to 7 under a stage) and The Steward's Fear (the facedown underworld cards under a location); every other game peeks each card. */
export const stacksUnder = (state: { game: ScenarioState }): boolean => state.game.sea != null || state.game.piles?.haradDeck !== undefined || state.game.capture != null || stewardsFear(state.game) || erelas(state.game);

const NONE: readonly string[] = [];
const EMPTY: readonly CardInstance[] = [];

/**
 * The characters in the attack in progress, by the enemy they fight: the declared defender, or the hero an undefended attack
 * hits once named; the attackers of a player attack. Only enemies engaged with `seat`, and only characters still in play: a hero the attack destroyed is in the discard pile and is not drawn beside its attacker.
 */
export function combatPairs(game: ScenarioState, seat: number): ReadonlyMap<string, { ids: readonly string[]; kind: FightKind }> {
  const pairs = new Map<string, { ids: readonly string[]; kind: FightKind }>();
  const engaged = engagedOf(game, seat);
  const attack = game.pendingAttack;
  if (attack && engaged.includes(attack.enemyId)) {
    const defended = attack.defenderId != null && !attack.undefended;
    // Every defender declared (Stand Together, rr.multiple-defenders), or the hero an undefended attack hits.
    const fighters = (defended ? declaredDefenders(attack) : [attack.heroId]).filter((id): id is string => id != null && game.cards[id] != null && inPlay(game.cards[id].zone));
    if (fighters.length > 0) pairs.set(attack.enemyId, { ids: fighters, kind: defended ? "defense" : "undefended" });
  }
  const strike = game.pendingStrike;
  if (strike && engaged.includes(strike.enemyId)) {
    const attackers = strike.attackerIds.filter((id) => game.cards[id] != null && inPlay(game.cards[id].zone));
    if (attackers.length > 0) pairs.set(strike.enemyId, { ids: attackers, kind: "attack" });
  }
  return pairs;
}

/**
 * The enemies the engagement area draws for the seat: those engaged with it, and Gollum while he attacks from the riddle area (131074:A:1), so the attack has an
 * attacker on the table and the hero it hits is drawn beside him. He lies in no seat's engaged list, so no other card or game reads this beyond the table.
 */
function engagedOf(game: ScenarioState, seat: number): readonly string[] {
  const own = game.seats[seat]?.engaged ?? NONE;
  const attack = game.pendingAttack;
  return attack != null && attack.seat === seat && game.cards[attack.enemyId]?.zone === "riddleArea" && !own.includes(attack.enemyId) ? [...own, attack.enemyId] : own;
}

function fightingIds(game: ScenarioState, seat: number): ReadonlySet<string> {
  return new Set([...combatPairs(game, seat).values()].flatMap((pair) => pair.ids));
}

/**
 * The instance ids a zone holds, for the seat the table shows. A one-card zone is a list of zero or one. While stages are separate (Breaking
 * of the Fellowship, stage 2B on) the staging area, the quest stage and the active location are the shown seat's own, and there is no second
 * active location of a shared quest: each seat has one (families/breaking/areas.ts).
 */
export function zoneIds(game: ScenarioState, zone: ZoneId, seat: number, facts?: ZoneFacts): readonly string[] {
  const owner = game.seats[seat];
  switch (zone) {
    case "questStage": {
      // A seat that has not chosen its stage yet (stage 2B resolving) still sees the shared stage.
      const stage = stageOf(game, seat) ?? game.questStage;
      return stage ? [stage] : NONE;
    }
    case "staging": {
      // The heroes in the staging area (The Long Arm of Mordor) are in play under no player's control: drawn here after the staging cards.
      // The boons area of The Hobbit ends the row (readouts/standalone-scenarios/hobbit.ts).
      const staged = [...stagedHeroIds(game), ...boonIds(game)];
      const cards = withArea(game, stagingOrder(game, areaOrShared(game, seat)));
      return staged.length > 0 ? [...cards, ...staged] : cards;
    }
    case "activeLocation": {
      const active = activeOf(game, seat);
      return active ? [active] : NONE;
    }
    case "secondActiveLocation":
      return !isSeparate(game) && game.widgets.secondActiveLocation && game.secondActiveLocation ? [game.secondActiveLocation] : NONE;
    case "engaged":
      return engagedOf(game, seat);
    case "play": {
      if (!owner) return NONE;
      // An attachment is in its controller's play list and on its host; the table draws it on the host only. A character in
      // the attack in progress is drawn beside the enemy it fights, in the engagement area.
      const fighting = fightingIds(game, seat);
      const here = [...owner.heroes, ...owner.play].filter((id) => {
        const card = game.cards[id];
        return card != null && card.host == null && !fighting.has(id);
      });
      // Then its ships, the Dream-chaser before any other (dcce.ship-objectives), then its heroes and the rest.
      const ships = facts ? shipsFirst(game, here, facts) : [];
      const rest = facts ? here.filter((id) => !ships.includes(id)) : here;
      // The hero this seat's player holds as the prisoner is still in play: facedown beside the seat's cards, with Mendor under it.
      return [...ships, ...rest, ...prisonersOfSeat(game, seat)];
    }
    case "hand":
      return owner?.hand ?? NONE;
  }
}

// The shown seat's staging area; the cards in no seat's area yet (the shared staging area stage 2B is dealing out) stay in view until each has an owner.
function areaOrShared(game: ScenarioState, seat: number): readonly string[] {
  const own = stagingOf(game, seat);
  if (!isSeparate(game)) return own;
  // The staging cards of a parked stage (Fog on the Barrow-downs, stage 3B with no player at it) are in no player's area: the table draws them in none, and a dial and the stage's preview name them (readouts/standalone-scenarios/barrow-downs.ts).
  if (parkedStage(game) != null) return own;
  const shared = sharedStaging(game);
  return shared.length > 0 ? [...own, ...shared] : own;
}

// The Stormcaller's area heads the staging row (dcce.stormcallers-area): its stage and its cards first, wherever they stand, then the rest of the staging area. A game with no area is unchanged.
function withArea(game: ScenarioState, ids: readonly string[]): readonly string[] {
  const group = areaGroup(game);
  if (group.length === 0) return ids;
  const heads = new Set(group);
  return [...group, ...ids.filter((id) => !heads.has(id))];
}

// The ship-objectives among `ids`, the Dream-chaser first (`shipRank`), the rest in the order they were given.
function shipsFirst(game: ScenarioState, ids: readonly string[], facts: ZoneFacts): string[] {
  const rank = (id: string) => facts.shipRank(game.cards[id]?.code ?? "");
  return ids.filter((id) => rank(id) != null).sort((a, b) => (rank(a) ?? 1) - (rank(b) ?? 1));
}

// An ally the active location guards (Arwen under Goblin Gate, 901402:B:1, the `guardedAlly` flag) is drawn under it in the active location's zone, not in the staging area.
const guardedAllyOf = (game: ScenarioState, card: CardInstance | undefined): readonly string[] => (card?.guard === true && card.host != null && flagged(game, card.host, "guardedAlly") ? [card.host] : []);
const heldUnderActive = (game: ScenarioState): string | null => guardedAllyOf(game, game.activeLocation ? game.cards[game.activeLocation] : undefined)[0] ?? null;

// The staging area's cards in the order the table draws them: each guarded objective is followed by the encounter cards attached to it
// (rr.guarded), so a guard stands beside the objective it guards.
function stagingOrder(game: ScenarioState, staging: readonly string[]): readonly string[] {
  const held = heldUnderActive(game);
  if (held != null && staging.includes(held)) return stagingOrder(game, staging.filter((id) => id !== held));
  if (!staging.some((id) => game.cards[id]?.guard === true)) return staging;
  const ordered: string[] = [];
  for (const id of staging) {
    const card = game.cards[id];
    if (!card || card.guard === true) continue;
    ordered.push(id);
    for (const attached of card.attachments) if (game.cards[attached]?.guard === true && staging.includes(attached)) ordered.push(attached);
  }
  // A guard whose objective left the staging area is a card of its own again.
  for (const id of staging) if (!ordered.includes(id)) ordered.push(id);
  return ordered;
}

function sameCards(previous: readonly CardInstance[], next: readonly CardInstance[]): boolean {
  if (previous.length !== next.length) return false;
  for (let at = 0; at < next.length; at += 1) if (previous[at] !== next[at]) return false;
  return true;
}

function sameEntries(previous: readonly ZoneEntry[], next: readonly ZoneEntry[]): boolean {
  if (previous.length !== next.length) return false;
  for (let index = 0; index < next.length; index += 1) {
    const a = previous[index];
    const b = next[index];
    if (!a || !b || a.card !== b.card || a.fight !== b.fight || a.area !== b.area || !sameCards(a.attached, b.attached) || !sameCards(a.paired, b.paired)) return false;
  }
  return true;
}

function cardsOf(game: ScenarioState, ids: readonly string[]): CardInstance[] {
  const out: CardInstance[] = [];
  for (const id of ids) {
    const card = game.cards[id];
    if (card) out.push(card);
  }
  return out;
}

function kindOf(type: string | null): ZoneEntry["kind"] {
  return type === "enemy" || type === "location" ? type : "other";
}

function entriesOf(game: ScenarioState, ids: readonly string[], pairs: ReturnType<typeof combatPairs>, facts?: ZoneFacts): ZoneEntry[] {
  const entries: ZoneEntry[] = [];
  // The Captives in play, read once for the zone (none in every game but The Uruk-hai's): the zone's cards then ask this list, not every card of the game.
  const held = ids.length > 0 ? captivesOf(game) : EMPTY;
  // The cards captured underneath each host (Escape from Mount Gram, the ally under The Lockholes), drawn facedown under it (mec108.captured-cards); none in any other game.
  const captured = ids.length > 0 ? capturedByHost(game) : null;
  for (const id of ids) {
    const card = game.cards[id];
    if (!card) continue;
    // An engaged enemy's shadow cards travel with it, so turning one up changes this zone's view.
    // The Ring-bearer facedown under the Watcher in the Water is drawn under it, in play and facedown (mec109.stage-4).
    // Mendor, captured with the prisoner, is drawn under it (01131:A:3). An encounter card guarding an objective is a card of the staging area
    // beside it, not a card drawn under it.
    const captive = card.zone === "staging" || card.zone === "captive" || card.zone === "activeLocation" ? captiveUnder(game, id) : null;
    // The Captives of The Uruk-hai lie under To Isengard! or the enemy that holds one, wherever that enemy is (staging or engaged): every one of them is drawn (families/captives).
    const captives = card.zone === "captive" || hostsCaptives(card.zone) ? (held.length === 0 ? NONE : captivesUnder(game, id, held)) : NONE;
    const capturedHere = captured?.get(id) ?? NONE;
    const under = captives.length > 0 ? captives : captive ? [captive] : capturedHere;
    // The enemies grappled with a location are drawn facedown under it, as its attachments are (dcce.grapple).
    // The enemies facedown under The Black Gate lie under it, one counted peek (144027:A:2); the facedown underworld cards under a location of The Steward's Fear the same way (06018:A:1).
    const gated = card.code === BLACK_GATE ? cardsUnder(game, id) : stackUnder(game, id);
    // The enemy faceup under Narrow Alleyway (16016:A:1) lies under it in every zone it can be in, drawn as an attachment is; none in any other game.
    const alleyway = underAlleyway(game, id);
    // The loot a location guards lies faceup under it, drawn as its attachments are (The Burglar's Turn, 22024:B:2); none in a game that dealt no loot deck.
    const loot = game.lootDecks ? lootUnder(game, id) : NONE;
    const attached = cardsOf(game, [...card.attachments.filter((other) => game.cards[other]?.guard !== true), ...loot, ...shadowCards(card), ...under, ...gated, ...alleyway, ...erelasLoot(game, id), ...(card.zone === "staging" ? grappledWith(game, id) : []), ...(card.zone === "activeLocation" ? guardedAllyOf(game, card) : [])]);
    const pair = pairs.get(id);
    const rank = facts?.shipRank(card.code) ?? null;
    const area = game.sea?.stormcaller || game.orcs ? areaRoleOf(game, id) : null;
    entries.push({ card, attached, ...(card.code !== BLACK_GATE && gated.length > 0 ? { stacked: gated } : {}), paired: pair ? cardsOf(game, pair.ids) : EMPTY, fight: pair?.kind ?? null, ...(facts ? { kind: kindOf(facts.typeOf(card.code)) } : {}), ...(rank != null ? { ship: rank } : {}), ...(area ? { area } : {}) });
  }
  return entries;
}

/**
 * A memoized selector for one zone of one seat. It returns the previous view when every card and attachment in the zone is
 * the same object as before, whatever else changed in the state.
 */
export function zoneSelector(zone: ZoneId, seat: number, facts?: ZoneFacts): (game: ScenarioState) => ZoneView {
  let previous: ZoneView | null = null;
  let lastGame: ScenarioState | null = null;
  return (game) => {
    // The same game object is the same view (a state is never changed once the reducer returns it): the store runs every selector on each
    // `set`, also one that changed no game (a card picked, a peek), so the zone is not walked again.
    if (previous && game === lastGame) return previous;
    lastGame = game;
    const pairs = zone === "engaged" ? combatPairs(game, seat) : new Map<string, { ids: readonly string[]; kind: FightKind }>();
    const entries = entriesOf(game, zoneIds(game, zone, seat, facts), pairs, facts);
    if (previous && sameEntries(previous.entries, entries)) return previous;
    previous = { zone, seat, entries };
    return previous;
  };
}

// A pile: how many cards it holds and, for a discard pile, the card on top (the last one put there).
// A deck also carries the encounter cards attached to it (Iron Shackles, 01105:A:1), drawn under it. The victory display also carries
// the two cards under its top, fanned behind it, and the Victory points its cards score (victoryPileSelector).
export type PileView = { pile: PileId; seat: number; ids: readonly string[]; top: CardInstance | null; attached?: readonly CardInstance[]; fan?: readonly CardInstance[]; points?: number };

/** A memoized selector for one pile: the same view while the pile's list and its top card are the same objects. */
export function pileSelector(pile: PileId, seat: number): (game: ScenarioState) => PileView {
  let previous: PileView | null = null;
  let lastGame: ScenarioState | null = null;
  return (game) => {
    if (previous && game === lastGame) return previous;
    lastGame = game;
    const ids = pileIds(game, pile, seat);
    const faceUp = opensList(pile);
    const last = ids[ids.length - 1];
    // The Uncharted deck shows its top card's Lost Island side; every copy of it is the same picture (dcce.uncharted-deck). The Grotto deck shows its top card's Grotto side, which the players may look at (dcce.grotto-deck).
    const topId = pile === "unchartedDeck" || pile === "grottoDeck" ? ids[0] : faceUp ? last : undefined;
    const top = topId ? (game.cards[topId] ?? null) : null;
    const attached = pile === "deck" ? cardsOf(game, game.seats[seat]?.deckAttached ?? NONE) : EMPTY;
    if (previous && previous.ids === ids && previous.top === top && sameCards(previous.attached ?? EMPTY, attached)) return previous;
    previous = { pile, seat, ids, top, attached };
    return previous;
  };
}

/** `first`: the seat holds the first player token; absent on every seat while no token is drawn (first-player.ts). */
export type SeatThreat = { seat: number; threat: number; eliminated: boolean; first?: boolean };

/** Threat of every seat in the save, the numbers the threat overlay draws. Same array while no threat changed and the first player token stayed. */
export function threatSelector(): (game: ScenarioState) => readonly SeatThreat[] {
  let previous: readonly SeatThreat[] = [];
  let lastGame: ScenarioState | null = null;
  return (game) => {
    if (game === lastGame) return previous;
    lastGame = game;
    const next = game.seats.slice(0, game.seatCount).map((seat, index) => ({ seat: index, threat: seat.threat, eliminated: seat.eliminated, ...(tokenSeat(game) != null ? { first: index === game.firstPlayer } : {}) }));
    const same = next.length === previous.length && next.every((row, index) => row.threat === previous[index]?.threat && row.eliminated === previous[index]?.eliminated && row.first === previous[index]?.first);
    if (same) return previous;
    previous = next;
    return next;
  };
}

function ticksOf(game: ScenarioState, ctx: ReduceContext, seat?: number): string {
  return threatRows(game, ctx, seat)
    .filter((row) => !row.blocked)
    .map((row) => row.cost)
    .join(",");
}

/**
 * The engagement costs of the enemies in staging that can be engaged, lowest first, as one string ("2,4"; "" for none): the ticks marked on a dial's
 * meter. A string compares by value, so a subscriber renders only when a cost changes. It is made for one context (`ctx`), and the same game
 * object gives the previous string without asking the engine again. Once stages are separate they are the enemies in the staging area of `shown`.
 */
export function tickKeySelector(ctx: ReduceContext, shown?: number): (game: ScenarioState) => string {
  let previous = "";
  let lastGame: ScenarioState | null = null;
  return (game) => {
    if (game === lastGame) return previous;
    lastGame = game;
    previous = ticksOf(game, ctx, shown);
    return previous;
  };
}

/**
 * The ticks of every dial, one key for each seat joined by "|": each seat's own staging area once stages are separate (mec109.multiple-staging-areas), the
 * one staging area for every dial before. Same string-by-value contract as `tickKeySelector`.
 */
export function dialTicksSelector(ctx: ReduceContext): (game: ScenarioState) => string {
  let previous = "";
  let lastGame: ScenarioState | null = null;
  return (game) => {
    if (game === lastGame) return previous;
    lastGame = game;
    previous = Array.from({ length: game.seatCount }, (_, seat) => ticksOf(game, ctx, isSeparate(game) ? seat : undefined)).join("|");
    return previous;
  };
}

/**
 * The seat the engine is asking, in range. It picks, pays and sends: the table's choices, the dock and the sheets are its, whichever
 * seat the table draws. Nothing about a peek can change it, so the picking code calls this and never `shownSeat`.
 */
export function actingSeat(game: ScenarioState): number {
  const seat = game.activeSeat;
  return seat >= 0 && seat < game.seatCount ? seat : 0;
}

/**
 * The seat whose staging area and stage the quest numbers (committed willpower against staging threat) read: the acting seat once stages are
 * separate, each seat quests against its own (mec109.multiple-staging-areas); undefined before, when the whole table is one area.
 */
export function questSeat(game: ScenarioState): number | undefined {
  return isSeparate(game) ? actingSeat(game) : undefined;
}

/**
 * The seat the table draws: the seat the player is peeking at (`viewed`, a UI-only choice of the table store; peek.ts), else the
 * acting seat, so a two-handed game follows the decision. A peek changes what is drawn and nothing else: whatever picks, pays or
 * sends reads `actingSeat`. At an online table `home` is the player's own seat and stands where the acting seat does.
 */
export function shownSeat(game: ScenarioState, viewed: number | null, home?: number | null): number {
  return viewed != null && viewed >= 0 && viewed < game.seatCount ? viewed : home != null ? homeSeat(game, home) : actingSeat(game);
}

/**
 * What a long press on a table card shows: the card, then each card attached to it, the loot it guards and each of its shadow
 * cards once face up. Attachments peek out only a strip from under their host, so the preview lists them, each one a full card to read.
 */
export function inspectTargets(game: ScenarioState, cardId: string): readonly string[] {
  const card = game.cards[cardId];
  if (!card) return [];
  const host = (card.host ? game.cards[card.host] : undefined) ?? card;
  // The loot a location guards is faceup (22024:B:2): a card to read with the location's attachments; so is the enemy under Narrow Alleyway (16016:A:1).
  const loot = game.lootDecks ? lootUnder(game, host.id) : NONE;
  const under = [...host.attachments, ...loot, ...underAlleyway(game, host.id), ...erelasLoot(game, host.id), ...guardedUnder(game, host.id), ...heldCharactersUnder(game, host.id), ...shadowCards(host)].filter((id) => game.cards[id] != null && game.cards[id]?.face !== "down");
  return [host.id, ...under];
}

/**
 * Whether a card is drawn whole on the table the seat sees, a full target for a tap: in staging, the active location or the
 * quest (the seat's own once stages are separate); in the seat's hand, heroes, play area or engagement area; fighting one of its enemies; or the top of its deck when
 * the rules let it be played from there. A card `folded` into a row's stack (row-fold.ts) is not. An attachment or a shadow card only peeks out under its host, so a choice among
 * them is made on a panel's tiles instead, unless the Avatars look draws the attachment as a diamond (`avatarAttached`) that opens a row of them over its host.
 */
export function onTableFor(game: ScenarioState, seat: number, folded?: ReadonlySet<string>, avatarAttached?: (cardId: string) => boolean): (cardId: string) => boolean {
  const fighting = fightingIds(game, seat);
  const onTable = (cardId: string): boolean => {
    const card = game.cards[cardId];
    if (!card) return false;
    // In the Avatars look an attachment is a diamond on its host and opens in a row over it (layout/avatar-fan.ts): it is on the table when its host is.
    if (card.host != null && avatarAttached?.(cardId) === true) return onTable(card.host);
    // A card folded into a row's stack is not drawn whole (row-fold.ts): a pick that reaches it opens as the choice tray.
    if (folded?.has(cardId)) return false;
    if (fighting.has(cardId)) return true;
    switch (card.zone) {
      // Once stages are separate the table draws the seat's own area, stage and active location: a card of another seat's is not on it.
      case "staging": {
        const area = areaOf(game, cardId);
        // A card of a parked stage's staging area is in no area: it is not on the table the seat sees.
        return area == null ? parkedStage(game) == null : area === seat;
      }
      case "activeLocation":
      case "secondActiveLocation":
        return !isSeparate(game) || activeOf(game, seat) === cardId;
      case "questStage":
        // The stages of The Battle of Five Armies are in play together but the quest area draws the current one: a choice among them opens as the tray.
        if (game.armies) return game.questStage === cardId;
        return !isSeparate(game) || stageOf(game, seat) === cardId || game.questStage === cardId;
      case "hand":
      case "heroes":
      case "engaged":
        return card.controller === seat;
      case "play":
        return card.host == null && card.controller === seat;
      case "deck":
        return game.seats[seat]?.deck[0] === cardId;
      default:
        return false;
    }
  };
  return onTable;
}

const LOOKED = new WeakMap<object, readonly CardInstance[]>();
const NO_LOOKED: readonly CardInstance[] = [];

/**
 * The cards a Sailing test looked at, still on top of the encounter deck, in the order they were looked at (dcce.sailing-tests): the table lays them in a strip, face up.
 * The same array for the same test, so a canvas that selects it renders only when the look changes.
 */
export function lookedOf(game: ScenarioState): readonly CardInstance[] {
  const test = game.sea?.sailing;
  if (test?.step !== "shift" && test?.step !== "look") return NO_LOOKED;
  const held = LOOKED.get(test);
  if (held) return held;
  const cards = cardsOf(game, test.looked);
  LOOKED.set(test, cards);
  return cards;
}

/** Whether a card is one of those a Sailing test looked at: its face is shown to every player, though the card is still on the deck. */
export function isLooked(game: ScenarioState, cardId: string): boolean {
  return lookedIds(game).includes(cardId);
}

/**
 * The victory display as a pile (docs/design-system-table.md, Piles): its newest card on top, the two before it fanned behind, and the
 * Victory points the cards score on the side they lie (`pointsOf`, the count the score adds up). Null while it is empty, so the table draws
 * no pile. The same view while the display's list, its cards and the modifiers are the same objects.
 */
export function victoryPileSelector(pointsOf: (game: ScenarioState, cardId: string) => number): (game: ScenarioState) => PileView | null {
  let previous: PileView | null = null;
  let held: { victory: ScenarioState["victory"]; cards: ScenarioState["cards"]; modifiers: ScenarioState["modifiers"] } | null = null;
  return (game) => {
    const ids = game.victory;
    if (ids.length === 0) {
      previous = null;
      held = null;
      return null;
    }
    if (previous && held && held.victory === ids && held.cards === game.cards && held.modifiers === game.modifiers) return previous;
    const top = game.cards[ids[ids.length - 1] as string] ?? null;
    const fan = cardsOf(game, ids.slice(Math.max(0, ids.length - 3), -1));
    const points = ids.reduce((sum, id) => sum + pointsOf(game, id), 0);
    held = { victory: ids, cards: game.cards, modifiers: game.modifiers };
    if (previous && previous.ids === ids && previous.top === top && previous.points === points && sameCards(previous.fan ?? EMPTY, fan)) return previous;
    previous = { pile: "victory", seat: 0, ids, top, fan, points };
    return previous;
  };
}
