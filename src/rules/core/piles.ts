// Rules: dcce.corsair-deck, dcce.uncharted-deck, emce.caves-deck, emce.evil-creatures-deck, rm.raven-deck (data/rules/entries.json). The decks that lie beside the encounter deck as zones of their own: where
// each keeps its card list, which discard pile goes with it, and the pure list operations moveCard (zones.ts) and the deck helpers (decks.ts) share. The Corsair deck and the Uncharted deck of the
// Dream-chaser box and the decks of `piles` (Ered Mithrin's, the Harad deck, The Weather Hills' Orc deck) read and write their lists through one accessor, so a deck is a row in DECKS and not another copy of the code. Types and pure helpers only.
import { shuffleIds } from "./seed.ts";
import type { CardInstance, ScenarioState } from "./state.ts";
import { updateCard } from "./state.ts";

/** The zones of the decks beside the encounter deck that are kept in `ScenarioState.piles` (the Caves, Evil Creatures, Balrog, Raven, Smaug, Spiders, Orc, Side Quest, Harad, Great Spider, Angmar Orc and Investigation decks, and the two seats' out-of-play decks of To Catch an Orc). The one list the zone types (`PileZone`, `ZoneName`, `Destination`, the dealt zones of the Setup) and the zone guard derive from. */
export const PILE_ZONES = ["cavesDeck", "evilCreaturesDeck", "evilCreaturesDiscard", "balrogDeck", "balrogDiscard", "ravenDeck", "ravenDiscard", "smaugDeck", "smaugDiscard", "spidersDeck", "orcsDeck", "sideQuestDeck", "haradDeck", "greatSpiderDeck", "angmarOrcDeck", "powerOfMordorDeck", "investigationDeck", "sackDeck", "sharkeyDeck", "stage2Pile", "stage3Pile", "stage4Pile", "stage5Pile", "stage6Pile", "riddleDeck", "wave1Deck", "wave2Deck", "villainDeck", "wolfDeck", "wolfDiscard", "riverDeck", "riverDiscard", "breeLandersDeck", "outOfPlay0", "outOfPlay1"] as const;
export type PileZone = (typeof PILE_ZONES)[number];
/** A zone that holds a list of card ids apart from the encounter deck: the Dream-chaser box's keep theirs in `corsairDeck`, `corsairDiscard` and `uncharted.deck`. */
const DECK_ZONES = [...PILE_ZONES, "corsairDeck", "corsairDiscard", "unchartedDeck"] as const;
export type DeckZone = (typeof DECK_ZONES)[number];
const DECK_ZONE_SET: ReadonlySet<string> = new Set(DECK_ZONES);

/** A deck and the discard pile it refills from, or null for a deck that has none. */
export type DeckZones = { readonly deck: DeckZone; readonly discard: DeckZone | null };

/** The named decks with a discard pile of their own: a card of the deck that would be discarded goes there, and the deck is shuffled from it when it runs out. */
export const DECKS = {
  corsair: { deck: "corsairDeck", discard: "corsairDiscard" },
  evilCreatures: { deck: "evilCreaturesDeck", discard: "evilCreaturesDiscard" },
  // The Balrog deck of Shadow and Flame's Nightmare deck (901801:A:2 to A:4): the shadow cards of Durin's Bane come from it and go to its discard pile.
  balrog: { deck: "balrogDeck", discard: "balrogDiscard" },
  // The Antlered Crown's Raven deck (rm.raven-deck): the six Dunland enemies the Setup creates, with a discard pile of its own. A Raven enemy that would leave play goes to it, and the deck is shuffled from it when it runs out.
  raven: { deck: "ravenDeck", discard: "ravenDiscard" },
  // The Battle of Lake-town's Smaug deck: nine cards shuffled apart from the encounter deck, with a discard pile of its own (docs/scenarios/standalone-scenarios/the-battle-of-lake-town.md, The Battle of Lake-town).
  smaug: { deck: "smaugDeck", discard: "smaugDiscard" },
  // We Must Away, Ere Break of Day's Sack deck (hob.sack-deck): a Sack card that leaves play for any reason goes back into it, and the deck is shuffled. It is its own discard pile.
  sack: { deck: "sackDeck", discard: "sackDeck" },
  // The Scouring of the Shire's Sharkey deck (alep.sharkey-deck): a Sharkey card goes to the bottom of it once its effects resolve, never to the discard pile.
  sharkey: { deck: "sharkeyDeck", discard: "sharkeyDeck" },
  // Sundown on the Shire's Wolf deck (alep.wolf-deck) and The Brandywine Pursuit's River deck (alep.river-deck), each with a discard pile of its own.
  wolf: { deck: "wolfDeck", discard: "wolfDiscard" },
  river: { deck: "riverDeck", discard: "riverDiscard" },
} as const satisfies Record<string, DeckZones>;

/** The decks with no discard pile: their cards are discarded to the encounter discard pile like any other encounter card (emce.caves-deck says nothing else), and an empty one stays empty. */
const PLAIN_PILES = {
  caves: { deck: "cavesDeck", discard: null },
  spiders: { deck: "spidersDeck", discard: null },
  orcs: { deck: "orcsDeck", discard: null },
  // Fire in the Night's side quest deck (emce.side-quests): its cards are revealed into the staging area, and a defeated one goes to the victory display.
  sideQuests: { deck: "sideQuestDeck", discard: null },
  // Journey to the Cross-roads' Harad deck (mec112.setup-journey-to-the-cross-roads): the Men of Harad set, shuffled facedown under The Cross-roads; its cards are revealed into the staging area or engaged, never discarded from it.
  harad: { deck: "haradDeck", discard: null },
  // Shelob's Lair's Great Spider set (mec112.setup-shelobs-lair): set aside out of play, shuffled into the encounter deck by The Spider's Pass; its cards are never discarded from it.
  greatSpider: { deck: "greatSpiderDeck", discard: null },
  // The Weather Hills' Orc deck (mec108.orc-deck): the Angmar Orcs enemies and Concealed Orc-camps, shuffled beside the quest deck; its cards go to the encounter discard pile, an empty deck is ignored.
  angmarOrcs: { deck: "angmarOrcDeck", discard: null },
  // The Temple of Doom's and The Fortress of Nurn's Power of Mordor deck (vom.power-of-mordor-deck-the-temple-of-doom): five encounter cards, revealed by Tribute to Mordor; a card of it that leaves play goes to the encounter discard pile, an empty deck loses the game.
  powerOfMordor: { deck: "powerOfMordorDeck", discard: null },
  // Murder at the Prancing Pony's Investigation deck (50701:A:1; docs/scenarios/standalone-scenarios/murder-at-the-prancing-pony.md, Murder at the Prancing Pony): eight Suspects and Hideouts and Taken by Surprise, facedown beside the quest deck, looked at and never drawn; a card of it that leaves goes to the encounter discard pile or into play.
  investigation: { deck: "investigationDeck", discard: null },
  // Fangs in the Dark's Bree-landers deck (alep.bree-landers-deck): revealed into the Bree-landers play area; a card of it that leaves play is removed from the game, an empty deck is ignored.
  breeLanders: { deck: "breeLandersDeck", discard: null },
} as const satisfies Record<string, DeckZones>;

/** The piles a record names (`pile` of the wilderland verbs): every deck of `piles`. */
export const NAMED_PILES = { evilCreatures: DECKS.evilCreatures, raven: DECKS.raven, smaug: DECKS.smaug, river: DECKS.river, ...PLAIN_PILES } as const;

/** The decks a card remembers it was dealt into (CardInstance.deck), so it goes back to that deck's own discard pile. */
const MARK: Readonly<Partial<Record<DeckZone, CardInstance["deck"]>>> = { evilCreaturesDeck: "evilCreatures", evilCreaturesDiscard: "evilCreatures", balrogDeck: "balrog", balrogDiscard: "balrog", ravenDeck: "raven", ravenDiscard: "raven", smaugDeck: "smaug", smaugDiscard: "smaug", sackDeck: "sack", sharkeyDeck: "sharkey", wolfDeck: "wolf", wolfDiscard: "wolf", riverDeck: "river", riverDiscard: "river" };

const NONE: readonly string[] = [];

/** Whether the zone is one of these decks or discard piles: moveCard (zones.ts) detaches a card from it, and attaches one to it, through this file. */
export function isDeckZone(zone: string): zone is DeckZone {
  return DECK_ZONE_SET.has(zone);
}

/** Whether the game has dealt the zone (`corsairDeck` or `piles` holds its list, `uncharted` exists): a deck the scenario did not deal is never refilled or revealed from. */
export function pileDealt(state: Pick<ScenarioState, "corsairDeck" | "corsairDiscard" | "uncharted" | "piles">, zone: DeckZone): boolean {
  switch (zone) {
    case "corsairDeck":
      return state.corsairDeck !== undefined;
    case "corsairDiscard":
      return state.corsairDiscard !== undefined;
    case "unchartedDeck":
      return state.uncharted !== undefined;
    default:
      return state.piles?.[zone] !== undefined;
  }
}

/** The ids in the zone, top first; empty when the game has not dealt it. */
export function pileOf(state: Pick<ScenarioState, "corsairDeck" | "corsairDiscard" | "uncharted" | "piles">, zone: DeckZone): readonly string[] {
  switch (zone) {
    case "corsairDeck":
      return state.corsairDeck ?? NONE;
    case "corsairDiscard":
      return state.corsairDiscard ?? NONE;
    case "unchartedDeck":
      return state.uncharted?.deck ?? NONE;
    default:
      return state.piles?.[zone] ?? NONE;
  }
}

/** The state with the zone's list replaced. The Uncharted deck lives inside `uncharted`, so a game without one is returned as it is. */
export function withPile(state: ScenarioState, zone: DeckZone, list: readonly string[]): ScenarioState {
  switch (zone) {
    case "corsairDeck":
      return { ...state, corsairDeck: list };
    case "corsairDiscard":
      return { ...state, corsairDiscard: list };
    case "unchartedDeck":
      return state.uncharted ? { ...state, uncharted: { ...state.uncharted, deck: list } } : state;
    default:
      return { ...state, piles: { ...state.piles, [zone]: list } };
  }
}

/** The card leaves the zone's list; the state is returned as it is when it was not in it. */
export function leavePile(state: ScenarioState, zone: DeckZone, id: string): ScenarioState {
  const list = pileOf(state, zone);
  return list.includes(id) ? withPile(state, zone, list.filter((other) => other !== id)) : state;
}

/** The card joins the bottom of the zone's list (once), and a card dealt into a deck with a discard pile of its own remembers which. */
export function joinPile(state: ScenarioState, zone: DeckZone, id: string): ScenarioState {
  const list = pileOf(state, zone);
  const joined = withPile(state, zone, list.includes(id) ? list : [...list, id]);
  const mark = MARK[zone];
  return mark !== undefined && joined.cards[id]?.deck !== mark ? updateCard(joined, id, { deck: mark }) : joined;
}

/** The zone's list shuffled with the game's seed: one roll for each card but the first (n - 1), so a list of one card or none leaves the seed cursor where it was. */
export function shufflePile(state: ScenarioState, zone: DeckZone): ScenarioState {
  const shuffled = shuffleIds(pileOf(state, zone), state.seed, state.seedCursor);
  return { ...withPile(state, zone, shuffled.ids), seedCursor: shuffled.cursor };
}

/** The first card of the zone's list. */
export function topOf(state: Pick<ScenarioState, "corsairDeck" | "corsairDiscard" | "uncharted" | "piles">, zone: DeckZone): string | undefined {
  return pileOf(state, zone)[0];
}

/** Where a card of a deck with a discard pile of its own goes when it would be discarded, or leave play for the victory display: the deck's own discard pile
 * ("place it in a separate Evil Creatures discard pile, even if it has victory points", emce.evil-creatures-deck). Any other destination is kept. */
export function deckRoute<Dest extends { zone: string }>(current: Pick<CardInstance, "deck" | "zone">, dest: Dest, inPlayNow: boolean): Dest | { zone: DeckZone } {
  if (current.deck === undefined) return dest;
  const discard = DECKS[current.deck].discard;
  if (dest.zone === "encounterDiscard" || (dest.zone === "victory" && inPlayNow && current.deck !== "river")) return { zone: discard };
  // An explored Main Current location keeps its way to the victory display (alep.river-deck sends only an unexplored one to the River discard pile).
  // Open reading: an Evil Creatures enemy a card shuffles into the encounter deck stays there (the destination is kept); emce.evil-creatures-deck says only where it goes when it leaves play.
  return dest;
}
