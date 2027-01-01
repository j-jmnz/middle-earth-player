// Rules: rr.campaign-setup-checklist, ltp.campaign-setup-checklist, rr.fellowship-of-heroes, ltp.fellowship-of-heroes,
// mec109.setup (data/rules/entries.json). The briefing turns a loadout (one saved deck per seat and the Ring-bearer slot)
// into either the opening start the checklist produces or the sentences that refuse it. Pure: the screen shows what
// this returns and deals only when `dealable` is true.
import { deckRulesOf, heroLimit, onePlayerCodes, traitPairOfDeck } from "../catalog/deck-rules.ts";
import { deckReadyRefusal } from "../catalog/deck-ready.ts";
import { formatDeckRefusal } from "../catalog/deck-save.ts";
import { lootCodes, lootRuleOf } from "../catalog/loot.ts";
import { storedMirrorLog } from "./alep-standalone/mirror-log.ts";
import { placementsAt, recordInstructions, startingResourceChoices, type Placement, type Difficulty, type ScenarioData, type StartingResources } from "../catalog/scenario-data.ts";
import { printedOf } from "../rules/core/printed.ts";
import { hasEncounterKeyword } from "../rules/families/sidequests/encounter.ts";
import type { StartScenario } from "../rules/setup/setup.ts";

import { BOON_COPIES } from "../rules/families/alep-standalone/mirror/earn.ts";
import { checklist, type ChecklistInput, type ChecklistPlan, type ChecklistStep, type Need } from "./checklist.ts";
import { optionalBoons, type OptionalBoon } from "./pool-cards/boon-choices.ts";
import { heroBansOf, MASTER_BURGLAR, masterBurglarHeroes, validateLoadout, type HeroBan, type LoadoutSeat, type SagaRules } from "./loadout.ts";
import { fallenVersions } from "./heroes/hero-titles.ts";
import type { CampaignLog } from "./log.ts";
import { logFacts } from "./log-facts.ts";
import { isNightmarePlayable, isPlayable } from "./playable.ts";
import { printedScenarioName, printedSetName } from "./printed-name.ts";
import { sagaRoleOf, titleBansOf, type SagaRole } from "./saga.ts";
import { buildStart, type PlayMode } from "./start.ts";
import type { World } from "./world.ts";
import type { ModeCard } from "./xp.ts";

// `mirrorLog`: the boons the seat's player has earned in The Mirror of Galadriel for each Villain objective code, one code for each copy (docs/architecture.md, Persistence). The briefing keeps what the player states; the Setup reads the log of the Villain chosen.
// `masterBurglar`: the starting hero its player attaches Master Burglar to at the Setup (503071:A:2); the player states the win the card asks for, and the briefing checks only the hero.
// `side`: the saved deck's side deck, one code per copy. A new deal always carries it (empty for none); a loadout stored before side
// decks has none, and its loot deck is not asked for (src/catalog/deck-ready.ts). `minimum`: the deck's least number of cards when it is
// under 50, a casual deck's or a printed list's (docs/brief.md, Deckbuilding); the loadout keeps it, so the game opens again whatever
// the setting says later.
export type BriefingSeat = { deckId: string | null; heroes: readonly string[]; deck: readonly string[]; side?: readonly string[] | undefined; minimum?: number | undefined; masterBurglar?: string | undefined; mirrorLog?: Readonly<Record<string, readonly string[]>> | undefined };

/** A briefing seat as a loadout stores it (save.ts, StoredLoadout): copies of its lists, the side deck always, the minimum only when the seat has one. */
export function storedSeat(seat: BriefingSeat): { deckId: string | null; heroes: string[]; deck: string[]; side: string[]; minimum?: number; masterBurglar?: string; mirrorLog?: Record<string, string[]> } {
  return { deckId: seat.deckId, heroes: [...seat.heroes], deck: [...seat.deck], side: [...(seat.side ?? [])], ...(seat.minimum != null ? { minimum: seat.minimum } : {}), ...(seat.masterBurglar ? { masterBurglar: seat.masterBurglar } : {}), ...storedMirrorLog(seat.mirrorLog) };
}

export type BriefingInput = {
  world: World;
  log: CampaignLog;
  seatCount: 1 | 2;
  seats: readonly BriefingSeat[];
  // The Ring-bearer slot: a Fellowship hero with the Ring-bearer trait, for the first seat. Used only when the deck has none.
  ringBearer: string | null;
  difficulty: Difficulty;
  // The resources each hero starts with, a house rule (docs/brief.md, Core round); the difficulty's printed number when absent.
  startingResources?: StartingResources | undefined;
  // Answers to the campaign card's own Setup choices, in the order the card asks them.
  choices?: readonly string[];
  // The player has read the threat penalty a hero change adds and accepts it.
  acceptPenalty?: boolean;
  // The Hard/Expert Mode card the players put next to the quest deck (dcce.hard-expert). Only a campaign with XP offers it.
  modeCard?: ModeCard | undefined;
  // The optional boons each seat leaves out of its deck, and whether the deal was stored before that choice (ChecklistInput).
  leftOut?: readonly string[];
  legacyPool?: boolean;
  legacyBoonDeal?: boolean;
};

export type Problem = { rule: string; message: string };

// The part of a briefing both modes read: the decks, the seat count and the Ring-bearer slot.
export type LoadoutInput = Pick<BriefingInput, "world" | "seatCount" | "seats" | "ringBearer">;

export type Briefing = {
  problems: Problem[];
  needs: Need | null;
  // The Ring-bearer slot is required: a saga campaign's first seat deck has no Fellowship Ring-bearer. Never outside a saga.
  needsRingBearer: boolean;
  // What the hero changes add to the permanent threat penalty. Zero when none, or when the campaign card waives it.
  penaltyAdded: number;
  penaltyWaived: boolean;
  steps: ChecklistStep[];
  dealable: boolean;
  // The boons of the pool each seat may leave out of its deck (ltp.campaign-pool).
  optionalBoons: OptionalBoon[];
};

export function isRingBearerCard(world: World, code: string): boolean {
  const card = world.cards.get(code);
  return card != null && card.type === "hero" && card.sphere === "fellowship" && card.traits.includes("Ring-bearer");
}

/** The saga hero the scenario gives the first player (src/campaign/saga.ts): the Ring-bearer slot, a granted ☺ hero, or none. */
export function sagaRole(world: World): SagaRole {
  return sagaRoleOf(world.campaign, world.scenario);
}

/** The Ring-bearer slot is asked for only where the scenario's saga hero is a Ring-bearer, when the first seat's deck brings none. */
export function needsRingBearerSlot(world: World, seat: BriefingSeat | undefined): boolean {
  return sagaRole(world).kind === "ringBearer" && !deckHasRingBearer(world, seat);
}

export function deckHasRingBearer(world: World, seat: BriefingSeat | undefined): boolean {
  return (seat?.heroes ?? []).some((code) => isRingBearerCard(world, code));
}

// The loadout the saga rules and the checklist read: the saved deck's heroes, and in front of them the slot's hero when the
// deck brings no Ring-bearer, or the ☺ hero the scenario grants the first player (☺ Aragorn: mec112.setting-up-the-game). A fallen hero is
// not special-cased here: step 2 of the checklist names it.
// A seat's contract takes its loot deck from the side deck (The Burglar's Turn): the cards that qualify, one of each title.
// The cards with the Encounter keyword in the side deck join the deck the setup reads, which sets them aside (hrd.encounter-keyword):
// "Player cards with the encounter keyword cannot be included in any player's deck ... each player may set up to 3 cards with the
// encounter keyword aside", the deck's own copies counted first.
export function loadoutOf(input: LoadoutInput): LoadoutSeat[] {
  const role = sagaRole(input.world);
  return input.seats.slice(0, input.seatCount).map((seat, index) => {
    const slot = role.kind === "ringBearer" && index === 0 && input.ringBearer && !deckHasRingBearer(input.world, seat) ? [input.ringBearer] : role.kind === "hero" && index === 0 && !seat.heroes.includes(role.hero) ? [role.hero] : [];
    const rule = lootRuleOf(input.world.effects, seat.deck);
    const loot = rule && input.world.deckFacts ? lootCodes(rule, deckCounts(seat.side ?? []), input.world.deckFacts) : [];
    // The deck's own hero limit (a contract's): the saga rules count the heroes besides the saga hero against it.
    const limit = heroLimit(deckRulesOf(input.world.effects, seat.deck));
    const deck = [...seat.deck, ...encounterAside(input.world, seat)];
    const pair = traitPairOfDeck(deckRulesOf(input.world.effects, seat.deck), seat.heroes, deckCounts(seat.deck), input.world.deckFacts);
    // Master Burglar comes from the collection, onto the hero the player chose (503071:A:2); loadoutProblems refuses a hero it cannot go on.
    const attachments = seat.masterBurglar && seat.heroes.includes(seat.masterBurglar) ? [{ host: seat.masterBurglar, code: MASTER_BURGLAR }] : [];
    return { heroes: [...slot, ...seat.heroes], deck, ...(loot.length > 0 ? { loot } : {}), ...(pair ? { traits: pair } : {}), ...(limit !== 3 ? { heroLimit: limit } : {}), ...(attachments.length > 0 ? { attachments } : {}), ...storedMirrorLog(seat.mirrorLog) };
  });
}

// The side deck's cards with the Encounter keyword that the setup sets aside: up to 3 for the seat, with those in its deck.
const ENCOUNTER_ASIDE = 3;
function encounterAside(world: World, seat: BriefingSeat): string[] {
  const encounter = (code: string) => hasEncounterKeyword(world, code);
  const room = ENCOUNTER_ASIDE - seat.deck.filter(encounter).length;
  return room > 0 ? (seat.side ?? []).filter(encounter).slice(0, room) : [];
}

// What the scenario's saga start adds to the loadout rules: the granted ☺ hero, and the titles the box refuses in standalone play too.
function sagaRulesOf(world: World): SagaRules {
  const role = sagaRole(world);
  return { hero: role.kind === "hero" ? role.hero : undefined, titleBans: titleBansOf(world.campaign, world.scenario), treasures: world.scenario.treasures };
}

const RULE_OF: Readonly<Record<string, string>> = {
  unknownCard: "Every card is in the catalog",
  fellowshipOutsideSaga: "Fellowship heroes only in a saga",
  twoFellowshipHeroes: "Only one Fellowship-sphere hero may start",
  secondFrodo: "One version of Frodo",
  secondVersion: "One version of the ☺ hero",
  bannedTitle: "A title the box refuses",
  stolenCard: "A unique card the Goblins stole",
  noRingBearer: "A Ring-bearer is required",
  tooManyHeroes: "Three heroes besides the Ring-bearer",
  ringInDeck: "The One Ring is not a deck card",
  sameHero: "No two players use the same hero",
  bannedHero: "A hero the campaign refuses in this scenario",
  undiscoveredTreasure: "A treasure must be discovered first",
  treasureSet: "A treasure of a set the scenario lists",
  bagginsOutsideHobbit: "Bilbo Baggins only in The Hobbit's scenarios",
  treasureCopies: "One copy of a treasure",
};

// A seat's saved deck as the deckbuilding check reads it: its heroes, and its cards counted by code.
function deckCounts(deck: readonly string[]): { code: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const code of deck) counts.set(code, (counts.get(code) ?? 0) + 1);
  return [...counts].map(([code, count]) => ({ code, count }));
}

const THORINS_COMPANY = "503070";

// What a loadout must satisfy before any deal, campaign or standalone: a saved deck per seat with one to three heroes
// (rr.deckbuilding), no fallen hero (the campaign's list; none in a standalone game), and the saga rules on the
// loadout (validateLoadout). A treasure in a deck is admitted when the log records it (`discovered`, emce.treasure).
export function loadoutProblems(input: LoadoutInput, fallen: readonly string[], bans: readonly HeroBan[] = [], discovered: readonly string[] = [], stolen: readonly (readonly string[])[] = []): { problems: Problem[]; loadout: LoadoutSeat[] } {
  const problems: Problem[] = [];
  const { world } = input;
  const nameOf = (code: string) => world.cards.get(code)?.name ?? code;
  input.seats.slice(0, input.seatCount).forEach((seat, index) => {
    const label = input.seatCount === 1 ? "The deck" : `Seat ${index + 1}'s deck`;
    if (seat.deckId == null) problems.push({ rule: "Choose a deck", message: `Choose a saved deck for seat ${index + 1}.` });
    else if (seat.heroes.length < 1 || seat.heroes.length > heroLimit(deckRulesOf(world.effects, seat.deck))) {
      const limit = heroLimit(deckRulesOf(world.effects, seat.deck));
      problems.push({ rule: limit === 3 ? "One to three heroes" : `One to ${limit} heroes`, message: `${label} has ${seat.heroes.length} heroes. A saved deck has one to ${limit === 3 ? "three" : limit}.` });
    } else if (world.deckFacts) {
      // A deck saves before it is ready to play (rr.deckbuilding); it is not dealt until it is. A contract's deckbuilding rules apply.
      // A treasure is no deck card for this check: it is outside the 50 card minimum (emce.treasure, hob.treasure-ohauh, hob.treasure-otd); validateLoadout admits or refuses it.
      // A contract that builds a loot deck needs it in the side deck (src/catalog/loot.ts).
      const side = seat.side ? deckCounts(seat.side) : undefined;
      const refusal = deckReadyRefusal(seat.heroes, deckCounts(seat.deck.filter((code) => world.cards.get(code)?.type !== "treasure")), world.deckFacts, world.effects, side, seat.minimum);
      if (refusal) problems.push({ rule: "The deck is ready to play", message: `${label} is not ready to play: ${formatDeckRefusal(refusal)}` });
    }
    for (const code of seat.heroes) {
      if (fallen.includes(code)) problems.push({ rule: "A fallen hero cannot start", message: `${nameOf(code)} is a fallen hero and cannot start.` });
    }
  });
  // "Cannot be included in your deck if another player has included this card in their deck" (309049:A:1): a card that two seats' decks hold is refused.
  for (const code of onePlayerCodes(world.effects)) {
    const holders = input.seats.slice(0, input.seatCount).filter((seat) => seat.deck.includes(code)).length;
    if (holders > 1) problems.push({ rule: "One player holds the card", message: `${nameOf(code)} can be in the deck of one player only.` });
  }
  // "This contract cannot be chosen unless you are playing a scenario featuring [baggins] Bilbo Baggins" (503070:A:1): a scenario features him when it deals a hero of the Baggins sphere.
  // The six official Hobbit saga scenarios grant Bilbo through `sagaStart.hero`, not through their cards.
  const isBilbo = (code: string) => world.cards.get(code)?.type === "hero" && world.cards.get(code)?.sphere === "baggins";
  const featuresBilbo = () => world.scenario.cards.some((card) => isBilbo(card.code)) || (world.scenario.sagaStart != null && "hero" in world.scenario.sagaStart && isBilbo(world.scenario.sagaStart.hero));
  if (input.seats.slice(0, input.seatCount).some((seat) => seat.deck.includes(THORINS_COMPANY)) && !featuresBilbo()) problems.push({ rule: "A scenario with Bilbo", message: `${nameOf(THORINS_COMPANY)} can be chosen only for a scenario that features Bilbo Baggins.` });
  // "You may attach this card from your collection to an eligible printed hero when you put your starting heroes into play" (503071:A:2): the player states the win, so the briefing checks the hero only.
  input.seats.slice(0, input.seatCount).forEach((seat, index) => {
    if (!seat.masterBurglar) return;
    if (!world.cards.has(MASTER_BURGLAR)) problems.push({ rule: "Master Burglar", message: `${nameOf(MASTER_BURGLAR)} is not in the catalog.` });
    else if (!masterBurglarHeroes(seat.heroes, world.cards).includes(seat.masterBurglar)) problems.push({ rule: "Master Burglar goes on a printed hero", message: `Seat ${index + 1}: ${nameOf(MASTER_BURGLAR)} goes on one of the player's starting heroes, and not on ${nameOf(seat.masterBurglar)} (alep.faq-503071).` });
  });
  // A Mirror log holds boons of the box, no more copies of one than it prints (alep.the-mirror-of-galadriel-earning-a-boon): a boon with no printed copy left cannot have been earned.
  input.seats.slice(0, input.seatCount).forEach((seat, index) => {
    for (const [villain, boons] of Object.entries(seat.mirrorLog ?? {})) {
      const copies = new Map<string, number>();
      for (const code of boons) copies.set(code, (copies.get(code) ?? 0) + 1);
      for (const [code, count] of copies) if (count > (BOON_COPIES[code] ?? 0)) problems.push({ rule: "The Mirror log holds printed boons", message: `Seat ${index + 1}: the Mirror log of ${nameOf(villain)} holds ${count} ${nameOf(code)}, and the box prints ${BOON_COPIES[code] ?? 0}.` });
    }
  });
  const loadout = loadoutOf(input);
  if (problems.length === 0) {
    for (const error of validateLoadout(loadout, world.cards, world.campaign.saga, bans, discovered, sagaRulesOf(world), stolen)) problems.push({ rule: RULE_OF[error.rule] ?? error.rule, message: error.message });
  }
  return { problems, loadout };
}

/** A scenario the app cannot deal yet is coming soon (user decision, 2026-11-01): the one refusal of a campaign briefing, a standalone one and a deal, in the same words. */
export function comingSoonProblems(world: World): Problem[] {
  return isPlayable(world.scenario.id) ? [] : [{ rule: "Coming soon", message: `${printedScenarioName(world.scenario.name)} is coming soon.` }];
}

function check(input: BriefingInput): { problems: Problem[]; loadout: LoadoutSeat[] } {
  const { problems, loadout } = loadoutProblems(input, input.log.fallenHeroesBySeat.flat(), heroBansOf(input.world.campaign, input.world.scenario.id), input.log.treasures, input.log.stolenCards);
  return { problems: [...comingSoonProblems(input.world), ...difficultyProblems(input.world, input.difficulty, input.startingResources), ...problems], loadout };
}

// Nightmare deals only where the scenario's Nightmare deck has an effect record for every printed line (NIGHTMARE_PLAYABLE).
// A number of starting resources the difficulty does not allow is refused: 0 on Easy, any number but the printed 0 on Nightmare.
export function difficultyProblems(world: World, difficulty: Difficulty, startingResources?: StartingResources): Problem[] {
  if (startingResources !== undefined && !startingResourceChoices(difficulty).includes(startingResources)) {
    return [{ rule: "Starting resources", message: `${difficulty} does not start a hero with ${startingResources} resources. It starts with ${startingResourceChoices(difficulty).join(", ")}${difficulty === "Nightmare" ? "" : " (house rule)"}.` }];
  }
  if (difficulty !== "Nightmare" || isNightmarePlayable(world.scenario.id)) return [];
  const name = printedScenarioName(world.scenario.name);
  return [{ rule: "Nightmare not playable yet", message: world.scenario.nightmare ? `${name} on Nightmare is not playable yet: some of its Nightmare cards have no effect record.` : `${name} has no Nightmare deck.` }];
}

// The scenario of a campaign deal. A cycle scenario has no Campaign Mode: it is played standalone only.
function campaignScenarioOf(world: World): ScenarioData {
  const { scenario } = world;
  if (scenario.campaignCard === undefined) throw new Error(`${scenario.id} is a cycle scenario: it has no campaign deal`);
  return scenario;
}

// Whether the scenario's campaign card waives the hero-change penalty; a cycle scenario has no campaign card.
function waivesPenalty(world: World): boolean {
  const card = world.scenario.campaignCard;
  return card !== undefined && recordInstructions(world.effects, card, "campaignSetup").some((instruction) => instruction.verb === "WaiveThreatPenalty");
}

// The checklist's input for a briefing and the loadout its check built.
function checklistInput(input: BriefingInput, loadout: ChecklistInput["seats"]): ChecklistInput {
  const { world, log } = input;
  return {
    log,
    scenario: campaignScenarioOf(world),
    seats: loadout,
    effects: world.effects,
    cards: world.cards,
    difficulty: input.difficulty,
    ...(input.choices ? { choices: input.choices } : {}),
    ...(input.leftOut ? { leftOut: input.leftOut } : {}),
    ...(input.legacyPool ? { legacyPool: true } : {}),
    ...(input.legacyBoonDeal ? { legacyBoonDeal: true } : {}),
  };
}

// Another version of a fallen hero, refused for a new deal alone: a game dealt with one before this check still opens (startFor does not run it).
function fallenVersionProblems({ world, log, seats, seatCount }: BriefingInput): Problem[] {
  const nameOf = (code: string) => world.cards.get(code)?.name;
  const versions = fallenVersions(log.fallenHeroesBySeat.flat(), seats.slice(0, seatCount).flatMap((seat) => seat.heroes), nameOf);
  // The ☺ hero the scenario grants takes the name off the list (mec112.campaign-mode-aragorn).
  const role = sagaRole(world);
  return versions.filter((code) => role.kind !== "hero" || code !== role.hero).map((code) => ({ rule: "A fallen hero cannot start", message: `${nameOf(code) ?? code} is a fallen hero and cannot start.` }));
}

export function briefing(input: BriefingInput): Briefing {
  const { world, log } = input;
  const checked = check(input);
  const { loadout } = checked;
  const problems = [...checked.problems, ...fallenVersionProblems(input)];
  const needsRingBearer = needsRingBearerSlot(world, input.seats[0]);
  const waived = waivesPenalty(world);
  const card = world.scenario.campaignCard;
  const removed = new Set((card === undefined ? [] : recordInstructions(world.effects, card, "campaignSetup")).flatMap((instruction) => (instruction.verb === "RemovePoolCards" ? instruction.codes : [])));
  const boons = optionalBoons([...log.campaignPool, ...log.carryIn], input.seatCount, world.cards, removed);
  const empty: Briefing = { problems, needs: null, needsRingBearer, penaltyAdded: 0, penaltyWaived: waived, steps: [], dealable: false, optionalBoons: boons };
  if (problems.length > 0) return empty;

  const plan = checklist(checklistInput(input, loadout));
  if (!plan.ok) {
    return { ...empty, needs: plan.needs, problems: plan.errors.map((message) => ({ rule: "Campaign Setup Checklist", message })) };
  }
  // The +1 each player takes when a fallen Aragorn leaves the list (mec112.campaign-mode-aragorn) is not a hero change and needs no acceptance.
  const penaltyAdded = plan.threatModifier - log.threatPenalty - plan.forcedPenalty;
  const unaccepted = penaltyAdded > 0 && input.acceptPenalty !== true;
  return {
    ...empty,
    penaltyAdded,
    steps: plan.steps,
    problems: unaccepted ? [{ rule: "Hero change", message: `Changing heroes adds ${penaltyAdded} to the threat penalty for the rest of the campaign. Accept it to deal.` }] : [],
    dealable: !unaccepted,
  };
}

/** The Setup answers a Restart of a deal older than BOON_DEAL_VERSION stores: the old ones fitted to the searches as they now stand (ChecklistInput `restartsOldDeal`). */
export function restartedChoices(input: BriefingInput): string[] {
  const plan = checklist({ ...checklistInput(input, check(input).loadout), restartsOldDeal: true });
  return plan.ok ? plan.answers : [...(input.choices ?? [])];
}

// The checklist plan of a briefing that is dealable. Throws when it is not, so a caller cannot deal a refused loadout.
export function checklistPlan(input: BriefingInput): Extract<ChecklistPlan, { ok: true }> {
  const { problems, loadout } = check(input);
  if (problems.length > 0) throw new Error(problems.map((problem) => problem.message).join(" "));
  const plan = checklist(checklistInput(input, loadout));
  if (!plan.ok) throw new Error(plan.errors.join(" ") || "The campaign card asks for a choice");
  return plan;
}

export function startFor(input: BriefingInput, seed: number): StartScenario {
  const plan = checklistPlan(input);
  const { world } = input;
  return buildStart({
    campaign: world.campaign,
    scenario: world.scenario,
    seatCount: input.seatCount,
    seed,
    threatModifier: plan.threatModifier,
    seats: plan.seats,
    difficulty: input.difficulty,
    ...(input.startingResources !== undefined ? { startingResources: input.startingResources } : {}),
    effects: world.effects,
    poolEncounterCards: plan.poolEncounterCards,
    poolEncounterOwners: plan.poolEncounterOwners,
    poolIntoPlay: plan.poolIntoPlay,
    removedFromEncounter: plan.removedFromEncounter,
    removedFromCaves: plan.removedFromCaves,
    ...(input.modeCard ? { modeCard: input.modeCard } : {}),
    // The log's structured facts (the pool as the checklist leaves it, with the cards the campaign card's Setup added); a Dream-chaser log adds its scalable cards' levels and its upgraded cards (buildStart adds the Hard/Expert card in play).
    facts: { prisoner: plan.log.prisoner, usedOnce: input.log.usedOnce, counters: input.log.counters, ...logFacts(input.log, plan.log, world.campaign.id, world.cards) },
  });
}

export type ScenarioFacts = {
  number: number;
  name: string;
  stages: string[];
  // The same stages by card code, for the screens that show their names in the card text's language.
  stageCodes: string[];
  sets: { name: string; count: number }[];
  deckSize: number;
  rules: string[];
};

// What the briefing says about the scenario itself: the stages in order, the encounter sets with the cards each
// contributes at the difficulty, and the special rules the scenario's data declares, by name. A standalone game has no
// campaign card, so its rules are not named there.
export function scenarioFacts(world: World, difficulty: Difficulty, mode: PlayMode = "campaign"): ScenarioFacts {
  const { scenario } = world;
  // The Hobbit's Setup sets its encounter cards aside and deals each into the pile of its Stage X Trait (503001:A:1), so the booklet's encounter pile is empty: those cards count as the encounter deck here.
  const inStagePile = (card: Placement) => card.pile === "setAside" && world.cards.has(card.code) && printedOf(world.cards, card.code).traits.some((trait) => /^Stage \d$/.test(trait));
  const encounter = placementsAt(scenario, difficulty).filter((card) => card.pile === "encounter" || inStagePile(card));
  const countOf = (card: (typeof encounter)[number]) => (difficulty === "Easy" ? card.easy : card.normal);
  const bySet = new Map<string, number>();
  for (const card of encounter) {
    const set = world.sets.get(card.code);
    if (set) bySet.set(set, (bySet.get(set) ?? 0) + countOf(card));
  }
  // A set the catalog has no rows for keeps the booklet's count; on Nightmare a set the recipe empties is 0, not the booklet's.
  // A numbered packet of a Fellowship event kit counts under its printed set (printedSetName), in the order the sets are listed.
  const listed = new Set(scenario.encounterSets.map((set) => set.name));
  const folded = new Map<string, number>();
  for (const set of scenario.encounterSets) {
    const name = printedSetName(set.name, listed);
    folded.set(name, (folded.get(name) ?? 0) + (bySet.get(set.name) ?? (difficulty === "Nightmare" ? 0 : set.count)));
  }
  const sets = [...folded].map(([name, count]) => ({ name, count }));
  // On Nightmare the deck's own set follows the booklet's, with the cards it shuffles in (the ones a Setup places are counted where
  // they replace a card, as the booklet's sets count theirs).
  const nightmareSet = difficulty === "Nightmare" ? world.sets.get(scenario.nightmare?.cards[0]?.code ?? "") : undefined;
  if (nightmareSet) sets.push({ name: nightmareSet, count: bySet.get(nightmareSet) ?? 0 });
  const rules: string[] = [];
  if (difficulty === "Nightmare") rules.push("Nightmare setup card");
  if (scenario.widgets.hide) rules.push("Hide");
  if (scenario.life != null) rules.push("Ring-bearer life");
  if (scenario.cards.some((card) => card.pile === "burden")) rules.push("Burden deck");
  if (scenario.widgets.secondActiveLocation) rules.push("Second active location");
  if (scenario.widgets.perSeatStaging) rules.push("Separate staging areas");
  if (mode === "campaign" && waivesPenalty(world)) rules.push("No hero-change penalty");
  const stageCodes = [...scenario.stages, ...(difficulty === "Nightmare" ? (scenario.nightmare?.questCards ?? []) : [])];
  return {
    number: scenario.number,
    name: printedScenarioName(scenario.name),
    stages: stageCodes.map((code) => (world.cards.has(code) ? printedOf(world.cards, code).name : code)),
    stageCodes,
    sets,
    deckSize: encounter.reduce((sum, card) => sum + countOf(card), 0),
    rules,
  };
}
