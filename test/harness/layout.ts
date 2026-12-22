import type { Effect, ScenarioDefinition } from "../../src/catalog/boundary.ts";
import { campaignScenario, scenarioDefinition, stageOf, type AnyScenarioData, type CampaignData } from "../../src/catalog/scenario-data.ts";
import { derivedEffects } from "../../src/catalog/effect-index.ts";
import { EFFECTS } from "../../src/effects/index.ts";
import { isCharacterType, printedFromCard, type PrintedCard } from "../../src/rules/core/printed.ts";
import { blankScenario, updateCard, withThreat, type Modifier } from "../../src/rules/core/state.ts";
import { addModifier } from "../../src/rules/core/modified-stat.ts";
import { settle } from "../../src/rules/engine/machine.ts";
import { attachTo, moveCard, spawn, type Destination } from "../../src/rules/core/zones.ts";
import type { ReduceContext, ScenarioState } from "../../src/rules/engine/reduce.ts";
import { attachmentTargets } from "../../src/rules/player/planning.ts";
import { holdCaptive } from "../../src/rules/families/captives/index.ts";
import { guardWith } from "../../src/rules/families/objectives/guard.ts";
import { withCaves, type CavesLayout } from "./caves/layout-caves.ts";
import { withRegions, type RegionsLayout } from "./regions/layout-regions.ts";
import { withHobbit, type HobbitLayout } from "./hobbit/layout-hobbit.ts";
import { withMirror, type MirrorLayout } from "./mirror/layout-mirror.ts";
import { withSiege, type SiegeLayout } from "./siege/layout-siege.ts";
import { setActive, syncIsland } from "../../src/rules/families/island/map.ts";
import { syncConstants } from "../../src/rules/interpret/constants.ts";
import { markSideQuests } from "../../src/rules/families/wilderland/night-quest.ts";
import { markProgressNoted } from "../../src/rules/families/angmar/progress.ts";
import { markProgressHeld } from "../../src/rules/families/long-dark/hold.ts";
import { markCapture } from "../../src/rules/families/captured/entry.ts";
import { markEnemyDamage } from "../../src/rules/families/encounter/patrol.ts";
import { takeHidden } from "../../src/rules/families/pelargir/hidden.ts";
import { takeControlOfLocation } from "../../src/rules/families/pelargir/location-control.ts";
import { CHALLENGERS, WAINRIDERS, withCircuit } from "../../src/rules/families/mordor/circuit.ts";
import { withTemperature } from "../../src/rules/families/haradrim/heat.ts";
import { withOrcsArea } from "../../src/rules/families/haradrim/orcs-area.ts";
import { markSeatedRows } from "../../src/rules/families/encounter/seated.ts";

import { gameCodes, loadAnyScenario, loadCampaigns } from "../../scripts/data/load-scenarios.ts";
import { loadCards } from "../../scripts/data/load-cards.ts";
import { collectionTaken } from "../../src/campaign/world.ts";

import { addStandIns, entry, fillerRecord, HERO, HERO2, HERO3, idOf, idsOf, opening, type Entry, type ScenePhase } from "./scene-kit.ts";
import { createBreeLandersDeck, dealBreeLanders, putBreeLanderIntoPlay } from "../../src/rules/families/fellsummer/fangs/deal.ts";
import { sideBCode, sideBSource } from "../../src/rules/families/fellsummer/side-b.ts";
import { BREE_OBJECTIVE, WOLFSBANE_JACK } from "../../src/rules/families/fellsummer/fangs/seat.ts";

// Test helper. A table built from a layout (cards by zone) for any scenario, from data/ alone: the data loading and `tableFromLayout`, which test/harness/card-spec.ts runs its rows on. scene-kit.ts re-exports
// everything here, so a scenario's tests import it from there.

/** A card the layout places: a code, or a code with its tokens (and the seat it belongs to, the first by default). */
export type Placed = Entry | { code: string; seat: number; damage?: number; resources?: number; upgraded?: true };

/** A card of a hand or a deck: a code (every seat gets one), or a code and the one seat that holds it. */
export type Dealt = string | { code: string; seat: number };

/** The zones a layout fills with a list of cards and no seat: a second deck, the Corsair or uncharted decks, the victory display. */
export type PileZone = Extract<Destination, { area?: number }>["zone"];

/**
 * A table by zone: what a card's behaviour needs and nothing else. The scenario's quest stages come from data/scenarios/<id>.json (the one
 * in `stage` is the current quest, the later ones the quest deck, the earlier ones set aside); the heroes are the plain-number stand-ins.
 * `deck` is the encounter deck, top first.
 */
export type Layout = {
  seats?: 1 | 2;
  // Fangs in the Dark: the Bree-landers' seat (the one after the players'), with Jack, the objective and the deck made as the Setup makes them; `play` names cards of the deck put into their play area (an Item is attached to Jack with `attached`), `asked` makes the engine ask their seat, `resources` are Jack's.
  bree?: { play?: readonly string[]; asked?: boolean; resources?: number };
  // The first player (the first seat by default): an effect that says "the first player" reads this seat, not the seat an event happened to.
  firstPlayer?: 0 | 1;
  seed?: number;
  stage?: string;
  // The quest cards of the game, in order, as a Quick-build leaves them (the 1A card, one stage 2 and one stage 3): a stage number reads the card's place among them. Absent: every quest card of the scenario.
  stages?: readonly string[];
  progress?: number;
  // The side the current quest stage shows (B by default; A for a stage 2 of a quest deck that has not flipped yet, 03070:A:1).
  side?: "A" | "B";
  // The heat tracker of Desert Crossing, as its Setup left it (16068:A:1): one table modifier with this value.
  temperature?: number;
  // The progress placed on the quest card this round, as the tally a progress cap reads (`questProgressPlaced`, families/caves/progress.ts): the cap dial shows it against the cap.
  progressPlaced?: number;
  // The Orcs' area of Race Across Harad as the Setup leaves it (17047:A:1): the set-aside stages (listed in `setAside` too) become the Orcs' quest deck, `place` joins the area, `members` are the cards of `staging` that move into it,
  // and `progress` sits on the Orcs' current stage.
  orcs?: { stages: readonly string[]; place?: readonly string[]; members?: readonly string[]; progress?: number };
  // A code, or a code with its tokens.
  active?: Entry;
  // The Nightmare setup card, side A faceup next to the quest deck, with its tokens (901001:A:2 counts on it).
  nightmare?: Entry;
  deck?: readonly string[];
  discard?: readonly string[];
  staging?: readonly Entry[];
  setAside?: readonly string[];
  victory?: readonly string[];
  engaged?: readonly Placed[];
  hand?: readonly Dealt[];
  deckOf?: readonly Dealt[];
  play?: readonly Placed[];
  // Heroes besides the stand-ins dh1 to dh3, placed in the heroes zone of their seat (Bilbo Baggins, the Baggins resources of a saga game: 132001).
  heroes?: readonly Placed[];
  phase?: ScenePhase;
  threat?: readonly [number, number];
  // Resources in the pool of every hero stand-in (a cost a row pays, a cancel).
  heroResources?: number;
  // The campaign card is on the table (a campaign game).
  campaign?: boolean;
  // The scenario's mode card lies beside the quest deck on its back, as a finished Setup leaves it (The Siege of Annúminas' Standard Game Mode, 50801:B:1).
  // `"easy"`: the scenario's Easy Mode card instead (The Hunt for the Dreadnaught, 40001:B:1).
  modeCard?: true | "easy";
  // Cards attached to the first card of `to`, wherever it lies (an attachment is spawned in play and attached). An objective on a character is a plain attachment in play here, controlled and marked claimed; `claimed` builds the one ClaimObjective leaves (zone attached, `claimedBy`).
  // `encounter`: an encounter card attached the way its own effect attaches it (zone attached, controlled by no one, not claimed): the Sack cards, the Troll Key and the Troll Purse; an enemy lies as an attachment (Mugash, 07024:A:2).
  attached?: readonly { code: string; to: string; encounter?: true; guard?: true; side?: "B" }[];
  // Objectives a hero holds, as ClaimObjective leaves them: `code` lies attached to the first card of `by` (zone attached, faceup, claimed, controlled by that hero's player).
  // `clue`: a double-sided card of The Aldburg Plot that lies on the hero showing its Clue side, face B (301018 to 301025).
  // With no `by`, the objective lies claimed in the first seat's play area, as an objective a player takes control of does (the Chickens of Sundown on the Shire).
  claimed?: readonly { code: string; by?: string; clue?: true }[];
  // The codes of the cards committed to the quest (a hero stand-in, an ally of `play`).
  committed?: readonly string[];
  // The codes of the cards that lie exhausted (every card of the code: a hero stand-in, an ally of `play`).
  exhaustedCards?: readonly string[];
  // The circuit of Challenge of the Wainriders as the Setup builds it, The Challengers and The Wainriders at these steps (0 to 12, a lap is 6): both objectives lie in the staging area and the stage The Challengers is at is the current quest.
  circuit?: { challengers: number; wainriders: number; damage?: number };
  // The pursuit value of The Uruk-hai, as its quest card's Setup set it (mec112.pursuit); absent: no tracker.
  pursuit?: number;
  // A hero stand-in lies faceup as a Captive under the card with the code `under` (The Uruk-hai, 143069:A:1); a list holds one for each (the allies and Abaan under the cards of The Dungeons of Cirith Gurat: the card named is the character).
  captive?: { hero: string; under: string } | readonly { hero: string; under: string }[];
  // Hero stand-ins held as The Long Arm of Mordor leaves them (16071:A:1, 16073:A:1): with no `under`, a hero in the staging area (a Captive no card holds); with `under`, a hero the enemy with that code guards.
  staged?: readonly { hero: string; under?: string }[];
  // Cards lying facedown under the first card with the code `to` (the enemies under The Black Gate, 144027:A:2); `up` lays one faceup (the enemy under Narrow Alleyway, 16016:A:1); `loot` lays a player card in the loot pile of the host, as Looter leaves it (faceup, in no one's control, owned by `owner`, the first seat by default).
  under?: readonly { code: string; to: string; up?: true; owner?: number; loot?: true }[];
  // Modifiers a card of the table holds from another, as its When Revealed record leaves them (the +2 and the immunity Southron Champion gives its enemy, 16040:A:1): the first card with `code` holds each from the first card with `from`, for as long as that card is in play.
  modified?: readonly { code: string; from: string; stats: readonly (readonly [Modifier["stat"], number])[] }[];
  // The Night objective in play beside the current quest (The Stone of Erech, 50301:A:1): a code, or a code with its progress.
  night?: Entry;
  // The time counters on the current quest stage (a Time X stage after some refresh phases: The Fords of Isen).
  timeCounters?: number;
  // The threat elimination level of every seat lowered this much for the rest of the game, as the stage's record leaves it (Trouble in Tharbad, 08066:B:2).
  eliminationReduction?: number;
  // The codes of the cards in a hand that cannot leave it, as the card's own effect leaves them (Ill Tidings, 07023:A:1).
  heldInHand?: readonly string[];
  // The scenario's saga hero (Bilbo Baggins in The Hobbit, the loadout deals him) is a hero of the first seat, with this many resources in his pool.
  sagaHero?: { resources?: number };
  // The table notes the cards placed in the encounter discard pile, as a Setup that sets `noteEncounterDiscards` leaves it (We Must Away, Ere Break of Day: the Key and the Purse hear their own discard).
  noteEncounterDiscards?: true;
  // The hidden cards of The Blood of Gondor a seat holds (a code for the first seat, or a code and its seat), the one taken first first: set aside facedown in that seat's play area, as the family's own take leaves them (families/pelargir/hidden.ts).
  hidden?: readonly Dealt[];
  // The locations of Assault on Osgiliath the first player controls: each is added to the staging area and taken by the family's own verb (families/pelargir/location-control.ts), so it lies in his play area, faceup and noted as controlled.
  controlled?: readonly string[];
  // Other zones that hold a list of cards (a second deck, a named pile); a seat's out-of-play deck (To Catch an Orc) lies facedown.
  piles?: Partial<Record<PileZone, readonly Entry[]>>;
  // The Island Map of Dream-chaser: the cells row by row (fifteen in five columns, eighteen in six, the Nightmare map of the Temple of the Deceived), the indexes of those that lie Uncharted side up, the index of the active one, the explored ones and the progress on a cell [index, progress].
  // The Caves Map of The Glittering Caves as its Setup leaves it (test/harness/caves/layout-caves.ts).
  caves?: CavesLayout;
  // The Middle-earth Map of The Nine are Abroad as its Setup leaves it (test/harness/regions/layout-regions.ts).
  regions?: RegionsLayout;
  // The four stages of The Siege of Erebor as its Setup leaves them (test/harness/siege/layout-siege.ts).
  siege?: SiegeLayout;
  // The boons, stage piles, Riddle Deck and tokens of The Hobbit as its Setup and stages leave them (test/harness/hobbit/layout-hobbit.ts).
  hobbit?: HobbitLayout;
  // The current wave deck, the Mirror logs, the faceup deck tops and the second active location of The Mirror of Galadriel (test/harness/mirror/layout-mirror.ts).
  mirror?: MirrorLayout;
  island?: { cells: readonly string[]; covered?: readonly number[]; at: number; explored?: readonly number[]; progress?: readonly (readonly [number, number])[] };
};

const seatOf = (item: Placed): number => (typeof item === "object" && "seat" in item ? item.seat : 0);
const dealtCode = (item: Dealt): string => (typeof item === "string" ? item : item.code);
const dealtTo = (item: Dealt, seat: number): boolean => typeof item === "string" || item.seat === seat;

export type LayoutTable = { state: ScenarioState; ctx: ReduceContext; hero: string; hero2: string; seat1Hero: string | null; definition: ScenarioDefinition; cards: Map<string, PrintedCard> };

// The printed cards are shared by every table of the scenario and never changed: each table takes its own copy (a table's context may be handed to code that adds stand-ins).
type Loaded = { data: AnyScenarioData; dealt: AnyScenarioData; campaign: CampaignData; cards: ReadonlyMap<string, PrintedCard> };
const LOADED = new Map<string, Loaded>();

// Every card of data/cards by code, read once.
let byCode: ReadonlyMap<string, ReturnType<typeof loadCards>[number]> | null = null;
function cardsByCode(): ReadonlyMap<string, ReturnType<typeof loadCards>[number]> {
  byCode ??= new Map(loadCards().map((card) => [card.code, card]));
  return byCode;
}

// The saga hero or the attachments the first player starts the scenario with (The One Ring in The Passage of the Marshes), so a layout can place them.
const sagaStartCodes = (data: AnyScenarioData): string[] => (data.sagaStart ? ("hero" in data.sagaStart ? [data.sagaStart.hero] : [...data.sagaStart.attached]) : []);

// The scenario's data, its campaign and the printed cards it deals (and the stand-ins), read once for each scenario.
function loadedWorld(scenarioId: string): Loaded {
  const known = LOADED.get(scenarioId);
  if (known) return known;
  const data = loadAnyScenario(scenarioId);
  const campaign = loadCampaigns().find((one) => one.scenarios.includes(scenarioId));
  if (!campaign) throw new Error(`no campaign plays ${scenarioId}`);
  const dealt = campaignScenario(data);
  const codes = new Set([...dealt.cards.flatMap((card) => (card.back != null ? [card.code, card.back] : [card.code])), ...dealt.campaignPlaced, ...(dealt.campaignCard !== undefined ? [dealt.campaignCard] : []), ...dealt.stages, ...gameCodes(campaign, data), ...sagaStartCodes(data), ...(data.treasures ?? []), ...(data.nightmare ? [data.nightmare.setupCard, ...data.nightmare.cards.map((card) => card.code), ...(data.nightmare.questCards ?? [])] : [])]);
  // The cards its records take from the collection by code (a Wave objective's deck), as the app's world loads them (src/campaign/world.ts, collectionTaken).
  for (const code of collectionTaken(EFFECTS, new Set(dealt.cards.map((card) => card.code)))) codes.add(code);
  const cards = new Map<string, PrintedCard>();
  for (const code of codes) {
    const card = cardsByCode().get(code);
    if (!card) throw new Error(`data/cards has no card ${code}`);
    cards.set(code, printedFromCard(card));
  }
  addStandIns(cards, ["f0", "f3", "place", "treachery", "attachment", "heroes"]);
  addStandIns(cards, ["filler", "event", "ally"], [0, 1, 2, 3]);
  const made = { data, dealt, campaign, cards };
  LOADED.set(scenarioId, made);
  return made;
}

// The scenario's definition for a list of records, built once for each scenario and list: a spec row builds many tables on the same two lists. The scenario's
// data and campaign are read once for each id (`loadedWorld`), so the id and the list name everything the definition reads.
const DEFINITIONS = new WeakMap<readonly Effect[], Map<string, ScenarioDefinition>>();

function definitionOf(scenarioId: string, world: Loaded, effects: readonly Effect[]): ScenarioDefinition {
  let byScenario = DEFINITIONS.get(effects);
  if (!byScenario) {
    byScenario = new Map();
    DEFINITIONS.set(effects, byScenario);
  }
  let definition = byScenario.get(scenarioId);
  if (!definition) {
    definition = scenarioDefinition(world.dealt, world.campaign, effects);
    byScenario.set(scenarioId, definition);
  }
  return definition;
}

// The list a table runs: the records and the do-nothing Action for the filler event, built once for each list (a derived list keeps its base's indexes).
const WITH_FILLER = new WeakMap<readonly Effect[], readonly Effect[]>();

function withFiller(effects: readonly Effect[]): readonly Effect[] {
  let list = WITH_FILLER.get(effects);
  if (!list) {
    list = derivedEffects(effects, () => true, [fillerRecord("filler")]);
    WITH_FILLER.set(effects, list);
  }
  return list;
}

/** The printed card of a code the scenario deals, or a stand-in. */
export function printedIn(scenarioId: string, code: string): PrintedCard | undefined {
  return loadedWorld(scenarioId).cards.get(code);
}

/**
 * A table built from a layout, with no scene file: the scenario's codes are read from data/scenarios/<scenarioId>.json and data/cards.
 * `effects` are the records the table runs (the authored ones by default); the do-nothing Action for the filler event is added to them. `extra` names
 * other cards of data/cards the layout places (a player card in the hand, `pnpm game scene`), added to this table's cards only. `round` is the round the table stands in (0, which the phase rail reads as the Setup, when absent).
 */
export function tableFromLayout(scenarioId: string, layout: Layout = {}, options: { effects?: readonly Effect[]; extra?: readonly string[]; round?: number } = {}): LayoutTable {
  const world = loadedWorld(scenarioId);
  const effects = options.effects ?? EFFECTS;
  // A layout that names a Nightmare quest card as its stage (Grimbeorn's Folly) has it after the printed stages, as the Nightmare deal does (src/campaign/start.ts).
  const printedDefinition = definitionOf(scenarioId, world, effects);
  const nightmareStages = world.dealt.nightmare?.questCards ?? [];
  const withNightmare = layout.stage != null && nightmareStages.includes(layout.stage) ? { ...printedDefinition, stages: [...printedDefinition.stages, ...nightmareStages.map((code) => stageOf(code, effects))] } : printedDefinition;
  const definition = layout.stages ? { ...withNightmare, stages: withNightmare.stages.filter((entry) => layout.stages?.includes(entry.code)) } : withNightmare;
  const cards = new Map(world.cards);
  for (const code of options.extra ?? []) {
    const card = cardsByCode().get(code);
    if (!card) throw new Error(`data/cards has no card ${code}`);
    if (!cards.has(code)) cards.set(code, printedFromCard(card));
  }
  const ctx: ReduceContext = { effects: withFiller(effects), cards };
  const stages = definition.stages.map((stage) => stage.code);
  const stage = layout.stage ?? stages[0] ?? "";
  const seats = layout.seats ?? 1;
  let state = blankScenario({ seatCount: seats, seed: layout.seed ?? 3, definition });
  const at = stages.indexOf(stage);
  for (const code of stages) {
    const index = stages.indexOf(code);
    const placed = index === at ? { zone: "questStage" as const } : index > at ? { zone: "questDeck" as const } : { zone: "setAside" as const };
    const spawned = spawn(state, code, placed, placed.zone === "questStage" ? (layout.side ?? "B") : "A");
    state = code === stage ? updateCard(spawned.state, spawned.id, { progress: layout.progress ?? 0 }) : spawned.state;
  }
  const first = spawn(state, HERO, { zone: "heroes", seat: 0 });
  const secondHero = spawn(first.state, HERO2, { zone: "heroes", seat: 0 });
  state = secondHero.state;
  let seat1Hero: string | null = null;
  if (seats === 2) {
    const other = spawn(state, HERO3, { zone: "heroes", seat: 1 });
    state = other.state;
    seat1Hero = other.id;
  }
  if (layout.bree) state = dealBreeLanders(state);
  for (let seat = 0; seat < seats; seat += 1) state = withThreat(state, seat, layout.threat?.[seat] ?? 28);
  for (let seat = 0; seat < seats; seat += 1) {
    for (const item of layout.hand ?? []) if (dealtTo(item, seat)) state = spawn(state, dealtCode(item), { zone: "hand", seat }).state;
    for (const item of layout.deckOf ?? []) if (dealtTo(item, seat)) state = spawn(state, dealtCode(item), { zone: "deck", seat }, "down").state;
  }
  if (layout.heroResources) for (const id of Object.keys(state.cards)) if (state.cards[id]?.zone === "heroes") state = updateCard(state, id, { resources: layout.heroResources });
  if (layout.temperature != null) state = withTemperature(state, layout.temperature);
  if (layout.progressPlaced) state = { ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "questProgressPlaced", amount: layout.progressPlaced, until: "endOfRound" }] };
  if (layout.noteEncounterDiscards) state = { ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "noteEncounterDiscards", amount: 1, until: "endOfGame" }] };
  if (layout.sagaHero && "hero" in (world.data.sagaStart ?? {})) {
    const saga = spawn(state, (world.data.sagaStart as { hero: string }).hero, { zone: "heroes", seat: 0 });
    state = updateCard(saga.state, saga.id, { resources: layout.sagaHero.resources ?? 0 });
  }
  const put = (code: string, dest: Destination, tokens: Entry = code, face?: "up" | "down"): void => {
    const row = entry(tokens);
    const spawned = spawn(state, code, dest, face);
    // A two-sided card whose back is another card takes that card's code when turned (fellsummer/side-b.ts).
    const source = row.upgraded ? cardsByCode().get(code) : undefined;
    const turned = source && sideBSource(source) ? { code: sideBCode(code) } : {};
    state = updateCard(spawned.state, spawned.id, { progress: row.progress, damage: row.damage, resources: row.resources, ...(row.upgraded ? { face: "B" as const, ...turned } : {}) });
  };
  for (const item of layout.heroes ?? []) put(entry(item).code, { zone: "heroes", seat: seatOf(item) }, item);
  for (const item of layout.play ?? []) put(entry(item).code, { zone: "play", seat: seatOf(item) }, item);
  for (const code of layout.deck ?? []) put(code, { zone: "encounterDeck" }, code, "down");
  for (const code of layout.discard ?? []) put(code, { zone: "encounterDiscard" });
  for (const item of layout.staging ?? []) put(entry(item).code, { zone: "staging" }, item);
  for (const code of layout.setAside ?? []) put(code, { zone: "setAside" }, code, "up");
  for (const item of layout.engaged ?? []) put(entry(item).code, { zone: "engaged", seat: seatOf(item) }, item);
  for (const code of layout.victory ?? []) put(code, { zone: "victory" });
  if (layout.active) put(entry(layout.active).code, { zone: "activeLocation" }, layout.active);
  if (layout.nightmare) put(entry(layout.nightmare).code, { zone: "nightmare" }, layout.nightmare, "up");
  if (layout.night) put(entry(layout.night).code, { zone: "nightObjective" }, layout.night, "up");
  if (layout.campaign && world.dealt.campaignCard !== undefined) put(world.dealt.campaignCard, { zone: "campaign" });
  const modeCode = layout.modeCard === "easy" && "easyModeCard" in world.data ? world.data.easyModeCard : layout.modeCard && "modeCard" in world.data ? world.data.modeCard : undefined;
  if (modeCode !== undefined) {
    const spawned = spawn(state, modeCode, { zone: "modeCard" });
    state = updateCard(spawned.state, spawned.id, { face: "B" });
  }
  if (layout.bree) state = withBree(state, layout.bree, cards, ctx);
  for (const [zone, items] of Object.entries(layout.piles ?? {}) as [PileZone, readonly Entry[]][]) for (const item of items) put(entry(item).code, { zone }, item, zone === "outOfPlay0" || zone === "outOfPlay1" ? "down" : undefined);
  for (const attachment of layout.attached ?? []) {
    const host = idOf(state, attachment.to);
    // `guard`: the card guards the objective `to` as Guarded leaves it: it stays in the staging area, attached to the objective, with the guard mark.
    if (attachment.guard) {
      const spawned = spawn(state, attachment.code, { zone: "staging" });
      state = guardWith(spawned.state, spawned.id, host);
      continue;
    }
    if (attachment.encounter) {
      const spawned = spawn(state, attachment.code, { zone: "play", seat: 0 });
      state = attachTo(moveCard(spawned.state, spawned.id, { zone: "attached" }), spawned.id, host);
      // `side: B`: the card lies on its back, controlled by the seat the host is engaged with; the settle turns the host as the card's turncoat record says (Roused Hobbits, 500016:B:1).
      state = updateCard(state, spawned.id, { controller: null, ...(attachment.side === "B" ? { face: "B" as const, controller: state.cards[host]?.controller ?? 0 } : {}), ...(cards.get(attachment.code)?.type === "enemy" ? { asAttachment: true } : {}) });
      if (attachment.side === "B") state = settle(state, ctx, []);
      continue;
    }
    const spawned = spawn(state, attachment.code, { zone: "play", seat: 0 });
    state = attachTo(spawned.state, spawned.id, host);
    // An objective attached to a character a player controls is a claimed one, controlled by that player (The Treachery of Rhudaur's Clues); one on an enemy or a location (Saruman's Staff, Thaurdir's burdens) is not.
    const hostCard = state.cards[host];
    const hostPrinted = hostCard ? cards.get(hostCard.code) : undefined;
    if (cards.get(attachment.code)?.type === "objective" && hostCard?.controller != null && hostPrinted != null && isCharacterType(hostPrinted)) state = updateCard(state, spawned.id, { claimed: true, controller: hostCard.controller, face: "up" });
  }
  for (const claim of layout.claimed ?? []) {
    const spawned = spawn(state, claim.code, claim.by == null ? { zone: "play", seat: 0 } : { zone: "staging" });
    state = claim.by == null ? updateCard(spawned.state, spawned.id, { claimed: true }) : claimedBy(spawned.state, spawned.id, idOf(spawned.state, claim.by));
    if (claim.clue) state = updateCard(state, spawned.id, { face: "B" });
  }
  for (const [index, hidden] of (layout.under ?? []).entries()) {
    const spawned = spawn(state, hidden.code, { zone: "under", locationId: idOf(state, hidden.to) }, "down");
    const faced = hidden.up ? updateCard(spawned.state, spawned.id, { face: "up" }) : spawned.state;
    // `owner`: the card is a player's, stacked under the host as a deck card is (Hideous Deeps, 22101:A:1).
    const owned = hidden.owner != null ? updateCard(faced, spawned.id, { owner: hidden.owner, stackedAt: index }) : faced;
    state = hidden.loot ? updateCard(owned, spawned.id, { face: "up", controller: null, owner: hidden.owner ?? 0, loot: true, stackedAt: index }) : owned;
  }
  for (const held of layout.modified ?? []) {
    const [holder, source] = [idOf(state, held.code), idOf(state, held.from)];
    state = { ...state, modifiers: [...state.modifiers, ...held.stats.map(([stat, amount]): Modifier => ({ instanceId: holder, sourceId: source, stat, amount, until: "whileSourceInPlay" }))] };
  }
  for (const held of layout.staged ?? []) {
    const placed = holdCaptive(state, idOf(state, held.hero), held.under ? idOf(state, held.under) : null);
    state = held.under ? updateCard(placed, idOf(placed, held.hero), { guardedHero: true }) : placed;
  }
  for (const held of layout.captive ? [layout.captive].flat() : []) state = holdCaptive(state, idOf(state, held.hero), idOf(state, held.under));
  if (layout.pursuit != null) state = { ...state, pursuit: layout.pursuit };
  if (layout.circuit) {
    for (const code of [WAINRIDERS, CHALLENGERS]) state = spawn(state, code, { zone: "staging" }, "up").state;
    state = withCircuit(state, layout.circuit.challengers, layout.circuit.wainriders, layout.circuit.damage);
  }
  for (const code of layout.exhaustedCards ?? []) for (const id of idsOf(state, code)) state = updateCard(state, id, { exhausted: true });
  if (layout.timeCounters != null && state.questStage) state = updateCard(state, state.questStage, { resources: layout.timeCounters });
  // `addModifier` takes card ids, so the seat's modifier is pushed as the stage's record leaves it.
  if (layout.eliminationReduction != null) {
    const reduction = layout.eliminationReduction;
    const lowered = Array.from({ length: seats }, (_, seat): Modifier => ({ instanceId: `seat:${seat}`, sourceId: state.questStage ?? "", stat: "eliminationReduction", amount: reduction, until: "endOfGame" }));
    state = { ...state, modifiers: [...state.modifiers, ...lowered] };
  }
  for (const code of layout.heldInHand ?? []) for (const id of idsOf(state, code)) state = addModifier(state, id, id, "cannotLeaveHand", 1, "endOfGame");
  for (const code of layout.committed ?? []) for (const id of idsOf(state, code)) state = updateCard(state, id, { committed: true });
  if (layout.orcs) state = withOrcsArea(state, layout.orcs);
  // A game that deals encounter side quests in its encounter deck reads the side quest rules, as its start notes (families/wilderland/night-quest.ts markSideQuests).
  state = markSideQuests(state, cards);
  state = markProgressNoted(state, ctx);
  // A game that deals Twisting Passage holds the progress placed on it for its test, as the start notes it (families/long-dark/hold.ts markProgressHeld).
  state = markProgressHeld(state, ctx);
  // The cards with Capture X, and the cards in every area, as Escape from Mount Gram's start notes them (families/captured/entry.ts markCapture).
  state = markCapture(state, ctx);
  // The enemies whose own Forced effect hears the damage dealt to them (families/encounter/patrol.ts markEnemyDamage).
  state = markEnemyDamage(state, ctx);
  state = markSeatedRows(state, ctx);
  state = { ...state, ...opening(layout.phase ?? "Quest"), ...(layout.firstPlayer != null ? { firstPlayer: layout.firstPlayer } : {}) };
  if (layout.bree?.asked && state.ally != null) state = { ...state, activeSeat: state.ally, planningSeat: state.ally };
  for (const item of layout.hidden ?? []) {
    // The card goes on top of the encounter deck and the family's own take sets it aside facedown in the seat's play area.
    const spawned = spawn(state, dealtCode(item), { zone: "encounterDeck" }, "down");
    const onTop = { ...spawned.state, encounterDeck: [spawned.id, ...spawned.state.encounterDeck.filter((id) => id !== spawned.id)] };
    state = takeHidden(onTop, typeof item === "string" ? 0 : item.seat, 1, []);
  }
  for (const code of layout.controlled ?? []) {
    const spawned = spawn(state, code, { zone: "staging" });
    state = takeControlOfLocation(spawned.state, { verb: "TakeControlOfLocation", card: "self" }, { seat: spawned.state.firstPlayer, sourceId: spawned.id }, ctx);
  }
  // The cells next to the marker stand in the staging area, as the Setup and every move leave them (syncIsland).
  if (layout.island) state = syncIsland(syncConstants(withIsland(state, layout.island, cards), ctx), ctx);
  if (layout.caves) state = withCaves(state, layout.caves);
  if (layout.regions) state = withRegions(state, layout.regions, ctx);
  if (layout.siege) state = withSiege(state, layout.siege);
  if (layout.hobbit) state = withHobbit(state, layout.hobbit);
  if (layout.mirror) state = withMirror(state, layout.mirror);
  if (options.round != null) state = { ...state, round: options.round };
  return { state: syncConstants(state, ctx), ctx, hero: first.id, hero2: secondHero.id, seat1Hero, definition, cards };
}

// The Bree-landers' cards of a layout, dealt set aside and then put where the Setup puts them.
const BREE_CODES = [BREE_OBJECTIVE, WOLFSBANE_JACK, "309053", "309054", "309055", "309056", "309057", "309058"];
function withBree(initial: ScenarioState, bree: NonNullable<Layout["bree"]>, cards: Map<string, PrintedCard>, ctx: ReduceContext): ScenarioState {
  let state = initial;
  for (const code of BREE_CODES) {
    if (!cards.has(code)) cards.set(code, printedFromCard(cardsByCode().get(code)!));
    state = spawn(state, code, { zone: "setAside" }, "up").state;
  }
  state = createBreeLandersDeck(state, ctx);
  for (const code of bree.play ?? []) state = putBreeLanderIntoPlay(state, idOf(state, code));
  if (bree.resources) state = updateCard(state, idOf(state, WOLFSBANE_JACK), { resources: bree.resources });
  return state;
}

// The Island Map of a layout: every cell spawned on the map (a covered one on its Uncharted side, B), the map and its explored cells noted as the Setup leaves them, then the active location set.
function withIsland(initial: ScenarioState, island: NonNullable<Layout["island"]>, cards: ReadonlyMap<string, PrintedCard>): ScenarioState {
  let state = initial;
  const double = [...cards.values()].filter((printed) => printed.keywords.uncharted).map((printed) => printed.code);
  state = { ...state, uncharted: { deck: [], codes: double } };
  const ids: string[] = [];
  island.cells.forEach((code, at) => {
    const spawned = spawn(state, code, { zone: "islandMap" }, island.covered?.includes(at) ? "B" : "A");
    state = spawned.state;
    ids.push(spawned.id);
  });
  const uncharted = state.uncharted;
  if (uncharted) state = { ...state, uncharted: { ...uncharted, island: { cells: ids, ...(ids.length === 18 ? { cols: 6 } : {}), ...(island.explored ? { explored: island.explored.flatMap((at) => (ids[at] ? [ids[at]] : [])) } : {}) } } };
  for (const [at, progress] of island.progress ?? []) if (ids[at]) state = updateCard(state, ids[at], { progress });
  return setActive(state, ids[island.at]);
}

/** The codes (sorted) of the cards that the first card of `code` in `made` can be attached to, with the first seat acting. */
export function attachTargetCodes(made: LayoutTable, code: string): string[] {
  return attachmentTargets({ ...made.state, activeSeat: 0 }, idOf(made.state, code), made.ctx).map((id) => made.state.cards[id]?.code ?? "").sort();
}

/**
 * A table with `enemy` and the filler enemy f0 engaged and the card `hand` in hand (a card outside the scenario: it joins `extra`, which takes
 * the cards of other codes too). It is the moment an attachment card is tried on the engaged enemies.
 */
export function engagedHandTable(scenarioId: string, hand: string, enemy: string, effects: readonly Effect[], extra: readonly string[] = [hand]): LayoutTable {
  return tableFromLayout(scenarioId, { engaged: [enemy, "f0"], hand: [hand] }, { effects, extra });
}

/** A scenario's `make`: `tableFromLayout` for `scenarioId` on the records it is given (all records by default). Write `const make = layoutTableFor(ID);`. */
export function layoutTableFor(scenarioId: string): (layout: Layout, effects?: readonly Effect[]) => LayoutTable {
  return (layout, effects = EFFECTS) => tableFromLayout(scenarioId, layout, { effects });
}

/** The objective `objectiveId` lies attached to the hero `heroId`, faceup, claimed and controlled by the hero's player, as ClaimObjective leaves it (families/objectives/index.ts). */
export function claimedBy(state: ScenarioState, objectiveId: string, heroId: string): ScenarioState {
  return updateCard(attachTo(moveCard(state, objectiveId, { zone: "attached" }), objectiveId, heroId), objectiveId, { face: "up", controller: state.cards[heroId]?.controller ?? 0, claimed: true });
}
