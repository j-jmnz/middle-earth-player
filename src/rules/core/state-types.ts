// The shape of a game: the scenario state the reducer returns, its seats, cards, windows and undo log. The helpers that read
// and build it are in state.ts, which re-exports every type here.
import type { Instruction, ScenarioDefinition } from "../../catalog/boundary.ts";

import type { DelayedEffect, Frame, GameEvent, HideFailure, Modifier, PendingAttack, PendingStrike, UsedEffect } from "../windows/frame-types.ts";
import type { EngineStep, PlayerIntent } from "./intents.ts";
import type { CampaignFacts, ResolutionLog } from "./campaign-state.ts";
import type { SeaState } from "../families/sea/types.ts";
import type { OrcsArea } from "../families/haradrim/orcs-types.ts";
import type { UnchartedState } from "../families/uncharted/types.ts";
import type { CavesState } from "../families/eorl/caves/types.ts";
import type { RegionState } from "../families/alep-standalone/regions/types.ts";
import type { SiegeState } from "../families/alep-standalone/siege/types.ts";
import type { HobbitState } from "../families/alep-standalone/hobbit/types.ts";
import type { MirrorState } from "../families/alep-standalone/mirror/types.ts";
import type { PileZone } from "./piles.ts";
import type { Discount } from "./discount-types.ts";
import type { ModeName, Phase } from "./mode-types.ts";
import type { Window } from "./window-types.ts";

export type { Discount, ModeName, Phase };
export type { Window };
export type {
  DelayedEffect,
  EffectData,
  CancelOffer,
  Frame,
  FrameData,
  FrameName,
  GameEvent,
  BurgleData,
  EscapeData,
  EscapeResult,
  FortitudeData,
  FortitudeResult,
  HideData,
  HideFailure,
  HideResult,
  Modifier,
  PendingAttack,
  PendingStrike,
  ResponseOffer,
  ResumeData,
  UsedEffect,
  QueueItem,
} from "../windows/frame-types.ts";

export type ZoneName =
  | "deck"
  | "hand"
  | "discard"
  | "heroes"
  | "play"
  | "engaged"
  | "seatStaging"
  | "staging"
  | "activeLocation"
  | "secondActiveLocation"
  | "questDeck"
  | "questStage"
  | "encounterDeck"
  | "encounterDiscard"
  | "burdenDeck"
  // The Corsair deck and its own discard pile (dcce.corsair-deck): out of play, like the encounter deck and its discard pile.
  | "corsairDeck"
  | "corsairDiscard"
  // The Uncharted deck (dcce.uncharted-deck), out of play, every card Lost Island side up; the Stormcaller's area (dcce.stormcallers-area) and the Island Map (dcce.island-map), in play, outside the staging area.
  | "unchartedDeck" | "stormcallerArea" | "islandMap" | "orcsArea" | "cavesMap" | "regionMap" | "boonsArea"
  // The decks beside the encounter deck in Ered Mithrin (emce.caves-deck, emce.evil-creatures-deck), out of play (core/piles.ts): the Caves deck, the Evil Creatures deck and its own discard pile, and the two encounter sets Lost in Mirkwood sets aside.
  | PileZone
  | "victory"
  | "setAside"
  | "removed"
  | "shadow"
  | "attached"
  // Facedown under a location, out of play (141049:A:1). The card's host is the location.
  | "under"
  // The campaign card next to the quest deck (rr.campaign-cards). Placed only when the card has an ability that works during
  // the scenario (a Response, a Forced effect, a constant, an Action), so it is in play: 141056:A:2.
  | "campaign"
  // The Nightmare setup card next to the quest deck, side A faceup, on Nightmare (docs/scenarios/nightmare.md, Nightmare): in play all game.
  | "nightmare"
  // The Hard/Expert Mode card next to the quest deck, on the side the players chose (dcce.hard-expert): in play all game. A zone of its own, so
  // nothing that reads the Nightmare setup card reads it.
  | "modeCard"
  // The Night objective beside the current quest (docs/scenarios/standalone-scenarios/the-stone-of-erech.md, The Stone of Erech): in play, controlled by nobody, one card at a time (families/erech/).
  | "nightObjective"
  // The riddle area (hob.riddle-area, families/riddles/): stage 2 of Dungeons Deep and Caverns Dim and the Gollum enemy lie in it, in play, outside the staging area; the objective Ring is attached to Bilbo Baggins, who stays among his seat's heroes.
  | "riddleArea"
  // The Ring-bearer, and the cards attached to it, facedown under the Watcher in the Water (mec109.stage-4): in play, controlled by nobody; the host is the Watcher.
  | "captive"
  // Out of play, facedown, under no player's control, still owned (`CardInstance.owner`): a card captured underneath another card (the host), or in a player's captured deck (no host, listed in `Seat.captured`; mec108.captured-cards, mec108.captured-deck).
  | "captured"
  | "grappled"; // Facedown on a location in the staging area by Grapple (dcce.grapple): in play, not in it, controlled by nobody; the host is the location.

export type CardFace = "up" | "down" | "A" | "B";

export type CardInstance = {
  id: string;
  code: string;
  zone: ZoneName;
  exhausted: boolean;
  // The phase the card was last readied in, `<round>:<phase>`, kept only while it cannot be readied more than once per phase
  // (readyOncePerPhase, 22134:B:2). Absent otherwise.
  readiedIn?: string;
  damage: number;
  progress: number;
  resources: number;
  host: string | null;
  attachments: readonly string[];
  committed: boolean;
  shadowId: string | null;
  // Shadow cards dealt beyond the first ("deal it an additional shadow card", 141069:A:2), in the order dealt. Absent when there are none.
  extraShadowIds?: readonly string[];
  face: CardFace;
  controller: number | null;
  // The seat whose area the card was the active location of when it left that slot, noted for a card that holds `remembersArea` (Langflood River, 906604:A:2: "add it to the staging area to the left" of the area that explored it). Absent otherwise.
  leftArea?: number;
  // A card whose printed text box was blank as it left play (Thrór's Key, 132016:A:2): its own abilities that hear it leave play stay blank (families/attachments/hold.ts noteLeavingBlank). Absent otherwise, and cleared when it enters play.
  leftBlank?: true;
  // The seat whose card it is, when another seat has taken control of it (Wandering Took, Stand and Fight). A discarded
  // card goes to its owner's discard pile.
  owner?: number;
  // Order in which the card entered play. Forced effects resolve oldest first.
  enteredPlay: number;
  // A hero card taken from the collection (families/misc/collection.ts): the id of the card whose effect brought it out.
  collection?: string;
  // A card put into play for a time ("At the end of the round, or if those heroes leave play, remove them from the game", 11212:A:2): when it leaves play it is removed from the game
  // (keywords.ts defeatedDestination). The end of the round is a delayed effect of the PutIntoPlay that set this.
  temporary?: true;
  // A hero chosen at the start of the game, marked only in a game whose records read it ("your starting heroes", 501053:A:1; families/sidequests/starting.ts).
  startingHero?: true;
  // On an attachment: the id of the hero card from the collection attached to it, whose game text and resource icon its host has.
  lends?: string;
  // A double-sided card whose two sides are two catalog cards (the Grotto and Underwater locations, dcce.grotto-deck): the code of the side it does not show. `code` is the side it shows, so every read of the card (traits, Threat, records) sees the side faceup; a flip swaps the two (families/uncharted/grotto.ts).
  other?: string;
  // A quest stage a Response took out of the quest deck (RemoveStage, The Siege of Cair Andros, ats.cair-andros-remove-stage): it lies set aside, never played, and the stage list says so.
  removedStage?: true;
  // A card held facedown as part of a prisoner (the hero, the cards attached to it, Mendor captured with it): it is blank and unusable until it is rescued (families/prisoner.ts, 01123:B:1).
  prisoner?: true;
  // The place the prisoner hero had among its seat's heroes, so a rescued (or swapped back) hero returns where it was (families/prisoner.ts).
  heroSlot?: number;
  // A hero an enemy guards (Carried Away, 18074:A:1): in play, facedown under the guard (the captive zone), controlled by no one. Its owner stays in the game while it is held (families/wilderland/carried.ts); `owner` is the seat that gets it back.
  guardedHero?: true;
  // A player card an encounter card holds faceup under it as a guarded objective (Carried Away's allies, a card under Necromancer's Pass, families/wizards-quest/held.ts): no copy of its title can be played or put into play while it lies there.
  heldTitle?: true;
  // With `heldTitle`: the held card does not bar playing a copy of its title (Misty Street, 301029:A:1, which prints no such bar).
  heldCopiesOk?: true;
  // With `heldTitle`: the title cannot be put into play either (Narrow Paths' guarded attachments, 51205:B:1: "cannot play or put into play").
  heldPutting?: true;
  // With `heldTitle`: the card returns to its owner's control in play when its holder leaves play, not to the hand: exhausted when true (Goblin Dungeon's ally, 51340:A:1), ready when false (Misty Street's ally, 301029:A:2).
  heldExhausted?: boolean;
  // A card the encounter deck found and Hidden Threat placed facedown under the main quest (families/wizards-quest/hidden.ts, 51241:A:1): it is revealed after the next time the players quest successfully. The number is the order it was placed in.
  hiddenAt?: number;
  // A card stacked facedown in a stack with an order, 0 for the top: under its host in play (The Lonely Mountain's treasures, families/burgle/stack.ts), or set aside in the underworld deck of The Steward's Fear (families/pelargir/underworld.ts). The cards stay out of play.
  stackedAt?: number;
  // A Captive of The Uruk-hai (families/captives): a hero faceup in the captive zone under To Isengard! or an enemy, in play, controlled by nobody. `owner` is the seat it belongs to, `heroSlot` its place among that seat's heroes.
  captive?: true;
  // A player card an enemy holds, faceup: under it (Hobgoblin, 18050:A:2) or attached to it (a boon Shagrat guards, 146069:B:1). It returns to its owner's hand once the holder is out of play (families/wilderland/kings.ts returnHeld). Set by GuardWithDeckTop and GuardWithSetAside.
  held?: true;
  // With `held`: the card is discarded, not returned to the hand, when its holder leaves play (Nameless Thing, 51351:A:1). Set by GuardWithDeckTop `discards`.
  heldDiscard?: true;
  // The damage on a card set aside "out of play (Do not remove damage tokens from it)" (Cold-Drake, 19024:A:1) stays on it as it enters play again. Set only by SetAsideInPlay with keepDamage.
  keepsDamage?: true;
  // An enemy attached to a character as an attachment (Wraith of Carn Dûm, 101157:A:1): it has no enemy text while it lies there, hears no leaving of play, and returns to the staging area as an enemy when its host leaves play (families/angmar/reanimate/attached.ts).
  // A card of the Investigation deck a look window has shown (families/investigation/look.ts): the Investigation List marks its name as checked off. The card stays facedown; nothing but the list reads it.
  seen?: true;
  // A player card in the loot pile of an enemy or objective (Looter X, families/eorl/looter.ts, alep.loot-piles): faceup under its holder, in no player's control; `owner` is the seat it came from, `stackedAt` its place in the pile, 0 for the first placed.
  loot?: true;
  asAttachment?: true | "discard";
  // A player card lying faceup on an enemy as an attachment with no title and no game text, taken from the top of a deck (Nameless Thing, families/nameless): its printed cost is its only active part. Set only by AttachDeckTop, and cleared once the card has left the enemy.
  nameless?: true;
  // A character made unconscious (Flies and Spiders, hob.unconscious-characters, families/poison): rotated 180 degrees on the table. It is also exhausted, which replaces ready and exhausted: it is neither for a filter (`state`), and only ReadyUnconscious readies it.
  unconscious?: true;
  // A card of a player deck attached facedown to a character as poison (hob.venom-poison, families/poison): out of play, zone under, hosted by the character, `owner` the seat whose deck it came from.
  poison?: true;
  // The enemy Lost in Mirkwood's stage 4A named the nemesis, until it leaves play (18076:A:1, families/wilderland/nemesis.ts).
  nemesis?: true;
  // An objective a player claimed and attached to a hero: when it leaves that hero it returns to the staging area, uncontrolled
  // (families/objectives.ts, 01108:A:2).
  claimed?: true;
  // An encounter card attached to a guarded objective as its guard (rr.guarded): it is unlinked from the objective when it leaves play,
  // or when it attaches itself to another card (families/objectives.ts).
  guard?: true;
  // The effect record that set a guarded treasure up (Lost in Mirkwood, families/wilderland/mirkwood.ts): the settle sweep credits the claim to it. Set only on a treasure a record's AttachRandomTreasure guarded.
  setUpBy?: string;
  // A card of the encounter deck or its discard pile that a search "shuffles into the second encounter deck": SetAsideEncounterDeck keeps it in the deck when it sets the rest aside (families/sea/swap.ts, 11215:B:1).
  carried?: true;
  // The named deck the card was dealt into, when that deck has a discard pile of its own (core/piles.ts): the card goes back to that discard pile, not the encounter discard pile, when it
  // leaves play (emce.evil-creatures-deck). Absent on every other card.
  deck?: "evilCreatures" | "balrog" | "raven" | "smaug" | "sack" | "sharkey";
};
export type Seat = {
  threat: number;
  deck: readonly string[];
  hand: readonly string[];
  discard: readonly string[];
  heroes: readonly string[];
  play: readonly string[];
  engaged: readonly string[];
  // This seat's own staging area, once stage 2B has created the separate areas (`ScenarioState.separate`): the ids of its encounter cards, a
  // subset of `ScenarioState.staging`, which keeps every staging card in any area (families/breaking/areas.ts).
  staging: readonly string[];
  // The seat's own quest stage while stages are separate (the stage 3 and 4 cards, zone questStage); `ScenarioState.questStage` is then null, unless a stage no player is at is parked in it (Fog on the Barrow-downs, `parkedStage`).
  // Absent in every other game (families/breaking/areas.ts).
  stage?: string;
  // The seat's own active location while stages are separate (the card, zone activeLocation); `ScenarioState.activeLocation` and `secondActiveLocation` then mirror the
  // seats' (seat 0's and seat 1's) for code that reads them outside a seat's view (families/breaking/areas.ts). Absent in every other game.
  active?: string;
  // This seat's captured deck, top card first (the cards in the zone `captured` with no host that this seat owns; mec108.captured-deck, families/captured/). Absent in a game with none.
  captured?: readonly string[];
  // The seat whose staging area and stage this seat shares after it joined that player (mec108.joining-another-player, families/captured/join.ts): its own staging, stage and active location are empty then. Absent while it has an area of its own.
  joined?: number;
  // The hero this seat chose to start with in Escape from Mount Gram (families/captured/deck.ts): the table's round-1 note reads its threat cost, and a hero rescued later is not it.
  startHero?: string;
  eliminated: boolean;
  // Encounter cards attached to the top of this seat's deck, oldest first (Iron Shackles, 01105:A:1; families/dungeon.ts). Absent when none.
  deckAttached?: readonly string[];
};
export type UndoLog = {
  phase: Phase;
  snapshot: ScenarioState | null;
  cards: Readonly<Record<string, CardInstance>> | null;
  intents: readonly PlayerIntent[];
  steps: readonly (readonly EngineStep[])[];
};
export type ScenarioState = {
  scenarioId: string;
  seatCount: 1 | 2;
  seats: readonly [Seat, Seat];
  staging: readonly string[];
  activeLocation: string | null;
  secondActiveLocation: string | null;
  questDeck: readonly string[];
  questStage: string | null;
  encounterDeck: readonly string[];
  encounterDiscard: readonly string[];
  // Present only when the scenario makes a burden deck (Flight to the Ford) or sets the Ring-bearer's life.
  burdenDeck?: readonly string[];
  // The Corsair deck and its discard pile, present once a scenario deals a Corsair deck (dcce.corsair-deck; families/sea/corsair.ts).
  corsairDeck?: readonly string[];
  corsairDiscard?: readonly string[];
  // The decks of Ered Mithrin by zone name, present once a scenario deals one (core/piles.ts, families/wilderland/decks.ts).
  piles?: Readonly<Partial<Record<PileZone, readonly string[]>>>;
  // The Uncharted deck and the codes of the double-sided locations that go back into it, present once a scenario deals one (families/uncharted.ts).
  uncharted?: UnchartedState;
  // The Caves Map of The Glittering Caves (alep.cave): the twelve cave cards in a grid and the tokens on them, present once its Setup has laid it out (families/eorl/caves/).
  caves?: CavesState;
  // The Middle-earth Map of The Nine are Abroad (alep.middle-earth-map): the ten regions in a grid, the group's current region and what lies on each, present once the game deals a region card (families/alep-standalone/regions/).
  regions?: RegionState;
  // The stages of The Siege of Erebor (alep.multiple-stages): the line of main quests with their staging areas and active locations, and the stage each seat is at. Absent in every other game; with it `separate` is true (families/alep-standalone/siege/).
  siege?: SiegeState;
  // The Hobbit (alep.the-hobbit-quest-structure): the cards exhausted for the riddles and the poison and barrel tokens. Absent in every other game (families/alep-standalone/hobbit/).
  hobbit?: HobbitState;
  // The Mirror of Galadriel (alep.faq-the-mirror-of-galadriel-decks): the four chosen objectives and the current wave deck. Absent in every other game (families/alep-standalone/mirror/).
  mirror?: MirrorState;
  // What the sea family keeps for a game with ships or the Stormcaller Elite: the heading, the cards that leave play by a route of their own, a Sailing test in progress. Absent in every other game (families/sea/types.ts).
  sea?: SeaState;
  // The Orcs' area of Race Across Harad: the Orcs' quest stage, its deck and the cards of the area (hrd.orcs-area). Absent in every other game (families/haradrim/orcs-types.ts).
  orcs?: OrcsArea;
  life?: number;
  victory: readonly string[];
  setAside: readonly string[];
  removed: readonly string[];
  cards: Readonly<Record<string, CardInstance>>;
  nextId: number;
  seed: number;
  seedCursor: number;
  phase: Phase;
  mode: ModeName;
  round: number;
  firstPlayer: number;
  activeSeat: number;
  window: Window | null;
  passed: readonly number[];
  mulliganTaken: boolean;
  // Cards each player does not draw in the starting hand (a Setup effect). The opening hand and a mulligan draw 6 minus this.
  openingHandReduction: number;
  mulliganSeats: readonly number[];
  lost: boolean;
  lossReason: string | null;
  failure: string | null;
  stageCleared: boolean;
  perilSeat: number | null;
  modifiers: readonly Modifier[];
  stack: readonly Frame[];
  frameSeq: number;
  // The phase the end-of-phase machinery last saw.
  boundaryPhase: Phase;
  clock: number;
  hideFailures: readonly HideFailure[];
  delayed: readonly DelayedEffect[];
  // Effects with a limit that have been used.
  uses: readonly UsedEffect[];
  revealCursor: { seats: readonly number[]; index: number } | null;
  // True between the two passes that resolve the quest.
  questResolved: boolean;
  // Stage 2B has created a staging area and a quest stage for each seat (`Seat.staging`, `Seat.stage`; families/breaking/areas.ts). Absent in every other game and until then.
  separate?: true;
  // The Ring-bearer stage 2A of Breaking of the Fellowship removed from the game (142062:A:1), and the cards attached to it with the zone each was in and the owner of
  // each player card, so Frodo's Choice can put them back into play under its revealer's control (142068:A:2; families/breaking/cards.ts takeRingBearer). Absent in every
  // other game, and once they are back.
  ringBearerOut?: { hero: string; owner: number | null; attachments: readonly RingBearerAttachment[] };
  // The heroes a card shuffled into their owners' decks (Lost and Alone, 04124:A:1): each is put into play when its owner draws it, and its seat is not out of heroes while it waits (families/deck/hero.ts). Absent in every game that shuffles none.
  heroesInDeck?: readonly string[];
  // The areas are isolated outside Escape from Mount Gram too: set while a player of Fog on the Barrow-downs is trapped at a stage of his own, so "each player", "the first player", "in play" and a player card's Doomed read the area (`isolatedAreas`, families/breaking/areas.ts). Dropped when the areas combine into one. Absent otherwise.
  isolated?: true;
  // Only on a seat's view of the state (families/breaking/areas.ts viewOf): the seat it is the view of. mergeView drops it.
  viewSeat?: number;
  // The seats whose stage has dealt its archery this combat phase while stages are separate (machine.ts startCombat).
  archeryDone?: readonly number[];
  // Phases still owed an additional instance, in the order they were asked for, and the mode the round goes on at once the additional instances are done (withMode, state.ts; "there is an additional instance of the chosen phase", 11213:A:2). Absent in every game until a card asks for one.
  extraPhases?: readonly Phase[];
  extraResume?: ModeName;
  // The phase the running additional instance followed (the phase that ended as it began), for the phase rail; absent when none is running.
  extraFollowed?: Phase;
  // Which instance of a phase is running: enterMode counts up when an additional instance begins, and the end-of-phase machinery (triggers.ts crossBoundary) compares it with `boundarySeq`, the count it last saw, so an instance of the phase in progress ends like any other phase. Absent in every game with no additional instance.
  phaseSeq?: number;
  boundarySeq?: number;
  // The lasting effects that expired as a phase or round ended, kept while crossBoundary (triggers.ts) collects the Forced effects and the Responses offered at that end (docs/scenarios/haradrim/beneath-the-sands.md, Readings); absent in every settled state. A game that ends on a loss before crossBoundary finishes keeps them.
  lapsedModifiers?: readonly Modifier[];
  // The seats that have had their travel opportunity this round while stages are separate: each seat in player order may travel to a location of its own
  // staging area (machine.ts, travel.ts).
  travelDone?: readonly number[];
  // The seats whose own quest phase ended this round while stages are separate ("End your quest phase (do not resolve the quest)", 148004:A:1): no more cards are revealed for them and their quest is not resolved
  // (quest/stage-reveal.ts resolveSeparate, which drops the list once every other seat has resolved). Absent otherwise.
  questEnded?: readonly number[];
  // Progress a stage 3B turned into cards to discard from the encounter deck, until the progress step is over (families/breaking/progress.ts).
  progressOwed?: readonly { seat: number; amount: number }[];
  stages: readonly { code: string; branch?: readonly string[]; look?: number; lookAny?: true; catchUp?: number; randomNext?: import("../../catalog/random-next.ts").RandomNext; attachedNext?: { code: string; then: string; otherwise: string }; deck?: true; ordered?: true }[];
  // The part number of the scenario's campaign card, in a campaign with XP (the amount `part`), and the campaign Setup instructions that resolve once the
  // quest card's Setup is done (ScenarioDefinition.afterSetup).
  part?: number;
  afterSetup?: { card: string; instructions: readonly Instruction[] };
  // The campaign Setup instructions that resolve after the quest card's Setup and before its side B's When Revealed (ScenarioDefinition.beforeReveal; Escape from Mount Gram).
  beforeReveal?: { card: string; instructions: readonly Instruction[] };
  // The pool cards whose Setup (AttachSelfToNamed) found no host yet and wait, set aside, for the quest card's Setup to put it into play (families/angmar/burdens.ts attachPending).
  pendingAttach?: readonly string[];
  // The damage each card has taken this round, for a card that takes no more than a number each round (the flag `damageCap`), and the threat each seat's
  // effects have lowered this round (the flag `threatReductionCap`). Kept only in a game that has such a card; cleared as the round ends.
  roundDamage?: Readonly<Record<string, number>>;
  // The damage healed from each character this round, for the flag `healCap` (145033:A:1). Kept only in a game that has such a card; cleared as the round ends.
  roundHealed?: Readonly<Record<string, number>>;
  threatLoweredBy?: Readonly<Record<number, number>>;
  // The threat each seat's player card effects have lowered this round (the flag `playerThreatReductionCap`, 19104:A:2). Kept only in a game that has such a card; cleared as the round ends.
  playerThreatLoweredBy?: Readonly<Record<number, number>>;
  // The location whose Discover keyword the travel step holds back until the Responses to the travel are done (emce.discover, families/wilderland/discover.ts); cleared when the keyword resolves.
  discoverHeld?: string;
  // The codes of the stages the quest advanced to, in order. Kept only by a quest that branches (BranchStage), for a Resolution that
  // reads which branch was taken ("If stage 3B was Beorn's Path", 01129:B:1).
  stagesReached?: readonly string[];
  // The defeated stage waits for the first player to choose the next one (LookAtStages): "due" until its record is pushed, "asking" while it runs, "ordering" once the stage is chosen and the first player orders the others for the bottom (LookAtStages `ordered`).
  stageChoice?: "due" | "asking" | "ordering";
  // The final stage that holds the win (the flag `holdsWin`, 02106:B:2) was defeated and waits for its own Forced effect to win or reset the quest (`holdStage`, families/quest/branch.ts). Absent otherwise.
  stageHeld?: string;
  setup: readonly Instruction[];
  widgets: ScenarioDefinition["widgets"];
  resolution: ScenarioDefinition["resolution"];
  // The next Resolution instruction to run, the seat it is asking, and what the resolution has recorded so far.
  resolutionAt: number;
  resolutionSeat: number;
  resolutionLog: ResolutionLog;
  // The treasures a Resolution drew for the players to choose from (ChooseRandomTreasure), while the choice is open: drawn once, with the game's seed.
  resolutionOffer?: readonly string[];
  engagement: { ordinal: number; engagedThisPass: boolean } | null;
  resolvedAttacks: readonly string[];
  // The enemies that made an immediate attack (outside the combat phase, or in it without using up their attack) in this phase of this round, present only after one did; read by attackedThisPhase (families/wilderland/assault.ts).
  immediateAttacks?: { round: number; phase: Phase; enemies: readonly string[] };
  // "round:step" for each framework action window opened this round (rr.framework-steps), so each opens once, and
  // "round:traveled" once the travel opportunity is taken or declined.
  stepWindows: readonly string[];
  // The active player of the planning phase: the one seat that may play allies and attachments in the window
  // (rr.step-2-2). Each seat has its turn in player order (rr.step-2-3). Null outside the planning phase.
  planningSeat: number | null;
  // "seat:enemyId" for each attack a seat declared this combat phase: one per enemy (faq.limitations-on-attacks).
  declaredAttacks: readonly string[];
  pendingAttack: PendingAttack | null;
  // The round the first player was asked whether a side quest is the current quest (families/wilderland/night.ts); kept only in a game with encounter side quests.
  sideAsked?: number;
  // The Battle of Five Armies (families/armies): stages 2, 3 and 4 are in play together (hob.multiple-stages-in-play), `stages` their card ids in quest order. `questStage` is the current quest stage among them; `asked` is the round the first player chose it (hob.current-quest-stage). Absent in every other game.
  armies?: { readonly stages: readonly string[]; readonly asked?: number };
  // The round the first player chose where the next Smaug goes (families/smaug/deck.ts); kept only in a game with a Smaug deck.
  smaugAsked?: number;
  // The game deals encounter side quests in its encounter deck, not in a side quest deck of its own (Intruders in Chetwood, mec108.side-quests): the side quest reads of families/wilderland/night-quest.ts apply. Set at the start (markSideQuests), absent in every other game.
  sideQuests?: true;
  // The game has a card that asks whether progress was placed on a side quest this round ("if no progress was placed on Lie Low this round", 10081:A:1): the engine notes each placement as `progressPlacedHere` (families/angmar/progress.ts). Set at the start (markProgressNoted), absent in every other game.
  progressNoted?: true;
  // The codes of the cards whose Forced effect hears `progressWouldBePlaced` (Twisting Passage, 04092:A:1): progress that would be placed on one of them in play waits for that effect (families/long-dark/hold.ts). Set at the start, absent in every other game.
  progressHeldBy?: readonly string[];
  pendingStrike: PendingStrike | null;
  // The seats whose threat was below 1 when the combat phase began, kept only in a game with an enemy that is considered engaged by threat (Durin's Bane, families/south/watcher.ts noteBelowThreat): an attack by it on such a seat is dealt no shadow card.
  belowThreat?: readonly number[];
  // A discard of several cards from the top of a deck that goes on one card at a time: each card's Responses are answered before the
  // next card is discarded (families/deck/one-at-a-time.ts). Kept only while a card in the game hears a card discarded from a deck.
  deckDiscard?: DeckDiscard;
  // Events raised by code that cannot offer responses itself. settle announces them when no window is open.
  pendingEvents?: readonly GameEvent[];
  // The cards in play that hear their own leaving by any route (`exitedPlay`); settle announces one once it is out of play (families/island/hand.ts). Kept only in a game with such a card.
  exitWatch?: readonly string[];
  // The cards each seat drew in the draw step at the beginning of this round's resource phase ("choose and discard 1 of those
  // cards", families/misc/pick.ts).
  resourceDrawn?: Readonly<Record<number, readonly string[]>>;
  // Set while some card in play or in a hand can answer damage just dealt ("cancel X damage just dealt"): a character's lethal
  // damage then waits for those Responses before it destroys the character (settle keeps it current).
  holdLethal?: true;
  // Set while a card of the game has a Response to `damageDealt` that asks about the attacking enemy (Harry Goatleaf, Bree Pony): the damage step then names the enemy on the event (families/eorl/bree/undefended.ts).
  damageOtherRead?: true;
  // The codes of the enemies dealt whose own Forced effect hears the damage dealt to them ("Before Patrol Leader is dealt damage, ...", 03014:A:1): the damage step offers them `damageDealt` like a character's. Absent in every other game (families/encounter/patrol.ts).
  enemyDamageHeard?: readonly string[];
  // The picks that span seats name the owner on each row of their sheet, as in the side quest games: a Setup line has the first player pick a hero of any player (Entering the Mines, 03064:A:1; families/encounter/seated.ts). Absent in every other game.
  seatedRows?: true;
  // The Setup lines of the players' heroes and contracts have been pushed (families/sidequests/setup.ts).
  playerSetup?: true;
  // The loot decks (The Burglar's Turn, 22024): the cards each seat chose at deckbuilding (`lootPlan`, codes), and the ids of the
  // loot deck each seat has built, top card first (families/sidequests/loot.ts).
  lootPlan?: readonly (readonly string[])[];
  lootDecks?: readonly (readonly string[])[];
  // Each seat's The Last Alliance pair, null for none (StartSeat.traits; families/alliance/).
  traitPairs?: readonly (readonly [string, string] | null)[];
  // The cards a player removed from the campaign pool during the game ("remove it from the campaign pool"), with the seat that
  // held the copy; the campaign log drops that entry when the scenario is won (campaign/log.ts).
  removedFromPool?: readonly { code: string; seat: number | null }[];
  // The campaign log's structured facts, when the scenario was started in Campaign Mode with any (CampaignFacts).
  campaignFacts?: CampaignFacts;
  // The Hard/Expert Mode card to put next to the quest deck at the end of setup (dcce.hard-expert); finishSetup places it.
  modeCard?: { code: string; side: "A" | "B" };
  // The cards the campaign card's Setup let each seat choose and the Resolution earns (Galdor's Counsel, 11182:A:2): the code and the seat that chose it, whether the copy is now in a hand, in play, in a
  // discard pile or in the victory display, and the cards a Forced effect of the campaign card gave (11194:A:3). Their number is the "for each of those copies" an amount reads (`plusChosen`); absent in a game with none.
  chosenAtSetup?: readonly { code: string; seat: number }[];
  // The pursuit value of The Uruk-hai (mec112.pursuit): the pursuit tracker beside the quest deck. Absent while the scenario sets none; the `pursuit` condition reads it.
  pursuit?: number;
  // Whether the encounter deck placed progress on the current quest stage itself in the last quest resolution under the Defense keyword (mec112.defense); absent in a game that never resolves one. The `encounterPlacedOnStage` condition reads it.
  defensePlaced?: boolean;
  // The cards each seat adds to its hand once every player has finished the mulligan (AddToHandAfterMulligan), by seat; dealt and
  // dropped when the opening hands are final.
  afterMulligan?: readonly (readonly string[])[];
  // The steps of a Setup that ran before the opening hands (The One Ring, startScenario in engine/reduce.ts): the first intent carries them in its steps, then the field is dropped.
  openingSteps?: readonly EngineStep[];
  // The cards a Setup before the opening hands put into a hand (The One Ring's Master card): a mulligan keeps them (docs/scenarios/vengeance-of-mordor.md, Player card readings). Absent in every other game.
  keptThroughMulligan?: readonly string[];
  // Cost reductions waiting for the next matching card a seat plays (ReduceNextCost). They end with the phase or the round.
  discounts?: readonly Discount[];
  // The player cards played from a hand this round, in order ("the first time you played a copy of ~ this round", "the first
  // Rohan ally you play each round"). Only this round's are kept.
  // `paid`: the pools that paid for it and how much each (Linhir Sea-captain's "paid all of its cost from a single hero").
  // `phase`: the phase it was played in when that was not the Planning phase ("the first non-unique card you play each planning phase"). `host`: the card an attachment was played on, noted only in a game whose records read it (Nob, 303072:A:1).
  played?: readonly { id: string; code: string; seat: number; round: number; phase?: string; host?: string; discard?: true; paid?: readonly { heroId: string; amount: number }[] }[];
  // The allies that entered play this round and the clock reading the count was taken at, in a game whose cards limit it (LimitEntries, families/sea/entries.ts).
  entries?: { round: number; mark: number; count: number; bySeat?: readonly number[] };
  // The cards that spent resources this round ("each hero ... that did not spend any resources this round").
  spent?: { round: number; ids: readonly string[] };
  // This round's quest (rr.step-3-4): the characters committed to it, and the seats whose quest succeeded ("If you quest
  // successfully this phase", "After Hirgon quests successfully"). Kept only in a game that reads it (families/costs/pay.ts).
  quested?: { round: number; committed: readonly string[]; succeeded: readonly number[]; failed?: readonly number[] };
  // Each seat's starting threat level (rr.initial-threat-level), kept at setup only when a card of the game reads it (04053:A:2).
  startingThreat?: readonly number[];
  // The codes in each seat's deck and hand as the game started, kept at setup only when a card of the game reads them (eorl/muster/collection.ts; "If no copy of that attachment was in your deck during setup", 305154:A:2).
  setupDecks?: readonly (readonly string[])[];
  // The seats a card in play keeps in the game at the threat elimination level (10124:A:2): eliminateEmpties asks that card
  // instead of eliminating the seat. settle keeps it current (families/quest/threat.ts).
  threatSaves?: readonly number[];
  // The seats that control an ally in play which can gain the hero card type (Prince Imrahil, 145005:A:1): a seat with no heroes left
  // is not eliminated until the play sweep has given that ally the type (families/play/sweep.ts, rr.card-types).
  heroSavers?: readonly number[];
  // The main quest card in play prints the Dire keyword (mec113.dire, families/black-gate/dire.ts): each seat's threat elimination level is 99. Kept by settle; absent otherwise.
  dire?: true;
  // The Fortitude tests players failed this round (mec113.fortitude-tests, families/mount-doom/failures.ts), for "if a player has failed a Fortitude test this round". Kept only once a test is failed; the round ends them.
  fortitudeFailures?: readonly HideFailure[];
  // The Embassy from the Dark Tower (146072:B:1, families/black-gate/embassy.ts): the player cards placed faceup in front of the players and the encounter cards placed faceup (all lie set aside, faceup, while the Embassy lasts), the pairs made in the order they were
  // paired, and how many pairs the running effect has taken (`at`: the pair it is on is `pairs[at - 1]`). Kept from EmbassyDeal to EmbassyEnd.
  embassy?: { readonly players: readonly string[]; readonly encounter: readonly string[]; readonly pairs: readonly { readonly player: string; readonly encounter: string }[]; readonly at: number };
  // The Siege values of the enemies destroyed and the locations explored in `round` (TallySiege, families/wilderland/dolguldur.ts), for Dol Guldur's city strength. Kept only in a game with such a card; a tally of an earlier round counts as 0.
  siegeTally?: { round: number; value: number };
  // A card of the game holds a player card under it (HoldPickedUnder, families/wizards-quest/held.ts): the settle sweep that gives held cards back runs only then.
  heldCards?: true;
  // The stage the quest left when it advanced to `to` past stages that were never played (AdvanceToStage, families/quest/branch.ts noteSkippedStage): "After a quest card is defeated" names it.
  stageLeft?: { to: string; from: string; bypassed?: true };
  // Escape from Mount Gram's captured cards (families/captured/): the Capture X each card prints by code, the codes that are "in each player's staging area" and the cards of those codes now in play (`here`), the rescue the running
  // effect made (the cards it returned to hands), and the permanent boons a hero held when it was put into the captured deck, set aside until the hero returns (boon id, hero id). Absent in every other game.
  capture?: { x: Readonly<Record<string, number>>; everyArea: readonly string[]; here: readonly string[]; instead: readonly string[]; refresh?: true; none?: boolean };
  rescued?: readonly string[];
  // The encounter side quest a quest card's RevealCard last revealed and the card whose effect revealed it (Across the Ettenmoors Nightmare: the setup card guards a safe location with the side quest the stage just revealed, families/nightmare/safe-steps.ts).
  revealedSideQuest?: { quest: string; by: string };
  // The seats that own the cards the last rescue returned (hand or play), each once, first player first (`ForEachPlayer seats: rescuers`).
  // Every card the last rescue returned, a hero put into play too (a hand card is in `rescued`).
  rescuedAll?: readonly string[];
  rescuedOwners?: readonly number[];
  heroBoons?: readonly (readonly [string, string])[];
  undo: UndoLog;
};

// The rest of a discard from the top of a deck (ScenarioState.deckDiscard): `left` cards are still to be discarded once the frame
// `under` is on top of the stack again (null: an empty stack; not yet read for a cost, paid before its effect's frame is pushed),
// `ids` are the cards discarded so far, and `finish` is the instruction whose count and X are read once the last card is
// discarded (none for a cost).
export type DeckDiscard = { seat: number; left: number; under?: string | null; ids: readonly string[]; finish?: { instruction: Extract<Instruction, { verb: "DiscardFromDeck" }>; sourceId: string | null; amount: number } };

/** A card attached to the Ring-bearer: a player card in a play area (`play`, with its owner) or an encounter card (`attached`). */
export type RingBearerAttachment = { id: string; zone: "play" | "attached"; owner: number | null };
