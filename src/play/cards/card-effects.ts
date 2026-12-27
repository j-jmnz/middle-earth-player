// Rules: rr.modifiers, rr.lasting-effects, rr.blank, rr.cannot (data/rules/entries.json).
//
// What effects do to a card right now, so the table can show it on the card: each printed number an effect raised or
// lowered (the engine's value against the printed one), each "cannot" an effect put on it, and the effects themselves in
// words for the preview. The numbers are read with the engine's modifiedStat; nothing here adds one up.
import type { Instruction, ModifierStat, ModifierUntil } from "../../catalog/boundary.ts";
import { memoOf, type StateMemo } from "../../rules/interpret/constant-records.ts";
import { captivesUnder } from "../../rules/families/captives/values.ts";
import { alliesUnder } from "../readouts/against-the-shadow/blood.ts";
import { aflameTally, burnTally } from "../../rules/families/aflame/values.ts";
import { cellOf, colsOf, COLS, islandOf } from "../../rules/families/island/map.ts";

import { aflameLine, aflameMark, burnLine, burnMark } from "../words/scenarios/aflame.ts";
import type { PlaceMark } from "../store/island-place.ts";
import { areaKind, areaRoleOf, stageFactsOf } from "../store/stormcaller-table.ts";
import { areaWordsOf } from "../words/area-words.ts";
import { shipLoss, type ShipLoss } from "../words/scenarios/grapple.ts";
import { heldWords } from "../words/scenarios/sea.ts";
import { BLANK_WORD, blankWords, noReadyWords, type BlankKeeps } from "../words/card-bars.ts";
import { ILL_TIDINGS_MARK } from "../words/scenarios/ring-maker/fords-table.ts";
import { ringMakerHeldMark } from "./ring-maker/held-mark.ts";
import { heldInHand } from "../../rules/families/ring-maker/hand.ts";
import { lootDeckWords, lootGuardWords } from "../words/loot.ts";
import { UNTIL } from "../words/list.ts";
import { steedsMark } from "../readouts/eorl/steeds.ts";
import { gapMark } from "../readouts/eorl/gap.ts";
import { lootChip, lootMark as erelasLootMark } from "../readouts/eorl/erelas.ts";
import { lootUnder } from "../../rules/families/sidequests/loot.ts";
import { alleywayMark, championMark, seizeMark } from "../readouts/haradrim/umbar.ts";
import { heldSeatChip } from "../readouts/haradrim/captured.ts";
import { surpriseMark } from "../readouts/eorl/beacon.ts";
import { attackersMark } from "../readouts/eorl/mounts.ts";
import { aldburgHeldMark } from "../readouts/eorl/aldburg.ts";
import { valeShieldMark } from "../readouts/against-the-shadow/vale.ts";
import { stagedSeatChip } from "../readouts/haradrim/staged.ts";
import { breeStashMark } from "../readouts/fell-summer/bree.ts";
import { consideredChip, guardedChip } from "../readouts/haradrim/serpent.ts";
import { alsoLocationOf, willowMark } from "../readouts/fell-summer/oldforest.ts";
import { stackMark } from "../readouts/against-the-shadow/stewards-fear.ts";
import { campMark, captiveMark } from "../readouts/mordor/camp.ts";
import { tavernMark } from "../readouts/mordor/tavern.ts";
import { capturedPill } from "../words/scenarios/angmar/gram-table.ts";
import { capturedOwners } from "../readouts/gram.ts";
import { capturedAllies } from "../readouts/standalone-scenarios/scouring.ts";
import { hiddenMark, isHeldFaceup, keptMark } from "../readouts/standalone-scenarios/wizards-quest.ts";
import { placedLimit } from "../../rules/families/uncharted/limit.ts";
import { modifiedStat, printedStat } from "../../rules/core/keywords.ts";
import { heldBy } from "../../rules/core/holder-classes.ts";
import { keywordsKept } from "../../rules/families/angmar/blank.ts";
import { isLocationCard, printedOf, type PrintedCard } from "../../rules/core/printed.ts";
import { effectById } from "../../rules/windows/listen.ts";
import { engagementCostOf, questPointsOf, questStatOf } from "../../rules/quest/quest.ts";
import { committedInStaging } from "../../rules/families/pelargir/committed.ts";
import type { ReduceContext } from "../../rules/engine/reduce.ts";
import { consideredEngagedSeats } from "../../rules/core/engaged.ts";
import { flagged, inPlay, livingSeats, modifierActive, type ScenarioState } from "../../rules/core/state.ts";

import { engagesAt } from "../store/foresight.ts";
import type { IconName } from "../../ui/icon-map.ts";
import { FLAGS, flagWord, type FlagBadge } from "./flags/card-flags.ts";
import { stagePoints } from "../readouts/objective.ts";
import { stageDefeatLoses } from "../readouts/fortress.ts";
import { determinedMark, type DeterminedMark } from "./determined-mark.ts";
import { poisonMark } from "./poison-mark.ts";
import { hobbitMark } from "./alep/hobbit-mark.ts";
import { mirrorMark } from "./alep/mirror-mark.ts";
import { deepsMark } from "../readouts/mordor/deeps-mark.ts";
import { nurnMark, stormHidden } from "../readouts/mordor/nurn-cards.ts";
import { deadSpeech } from "./realm-preview.ts";
import { sideQuestMark, stagedSideQuest, type SideQuestMark } from "./side-quest-mark.ts";

export type BadgeStat = "willpower" | "attack" | "defense" | "hitPoints" | "threat" | "questPoints" | "engagementCost";

// A printed number an effect changed: its icon, the engine's value now and how far it is from the printed one. `lasting`
// when every effect behind it ends with the phase, the round or the attack (the forest spider's +1 until the end of the
// round), so the pill shows it will go (rr.lasting-effects).
// `floored`: the effects take the number past its floor of 0 (Ithilien Road's "engagement cost is 0": -99 on a 34), so the preview and the screen reader say the 0 and not the difference.
export type StatBadge = { stat: BadgeStat; icon: IconName; word: string; value: number; delta: number; lasting: boolean; floored: boolean };

/** The chip's text: the number now, not the change, since the chip may stand over the printed one (user request, 2026-12-26). Its colour and its triangle say which way it moved (`Badges`). */
export const chipText = (badge: StatBadge): string => String(badge.value);

// Whether the active modifiers lower a stat below 0 (the floor): the number a "-99" modifier prints would be a lie, so it is worded as 0.
function overshoots(modifiers: readonly ScenarioState["modifiers"][number][], base: number): boolean {
  const lowered = modifiers.reduce((total, modifier) => (!modifier.set && modifier.amount < 0 ? total + modifier.amount : total), 0);
  return base + lowered < 0;
}

export type CardEffects = { stats: readonly StatBadge[]; flags: readonly FlagBadge[] };

const STAT_ICON: Readonly<Record<BadgeStat, IconName>> = {
  willpower: "willpower",
  attack: "attack",
  defense: "defense",
  hitPoints: "hitPoints",
  threat: "threat",
  questPoints: "questPoints",
  engagementCost: "engagementCost",
};

/** The word for each stat, as the table says it (the quest total says the one the stage counts, phases/quest-stat.ts). */
export const STAT_WORD: Readonly<Record<BadgeStat, string>> = {
  willpower: "Willpower",
  attack: "Attack",
  defense: "Defense",
  hitPoints: "Hit points",
  threat: "Threat",
  questPoints: "Quest points",
  engagementCost: "Engagement cost",
};

// The numbers a card of this type prints, in the order the card shows them.
function statsOf(printed: PrintedCard): readonly BadgeStat[] {
  // A location, or an Objective-Location (Lost in Mirkwood), which travels and takes progress like one, shows a location's numbers.
  // A location that is also an enemy (Secrets of the Old Forest) shows both kinds of numbers.
  if (printed.alsoLocation) return ["engagementCost", "threat", "attack", "defense", "questPoints"];
  if (isLocationCard(printed)) return ["threat", "questPoints"];
  switch (printed.type) {
    case "enemy":
      return ["engagementCost", "threat", "attack", "defense", "hitPoints"];
    case "quest":
      return ["questPoints"];
    default:
      return printed.willpower != null || printed.attack != null || printed.defense != null ? ["willpower", "attack", "defense", "hitPoints"] : [];
  }
}

function printedValue(printed: PrintedCard, stat: BadgeStat): number | null {
  return stat === "hitPoints" ? (printed.health ?? null) : (printed[stat] ?? null);
}

// A card's edge shows this many effect pills, then one pill for the rest (the preview lists all of them).
export const BADGE_CAP = 2;

/** The words on the night pill that stands for the effect pills left out ("2 more"): always with its word, since a number alone reads as a stat (more-pill.native.tsx where the words do not fit). */
export const moreText = (hidden: number): string => `${hidden} more`;

/** How many of `total` effect pills are drawn and how many hide behind that pill, given the rows that fit on the card's edge. */
export function badgeSplit(total: number, room: number): { shown: number; hidden: number } {
  const fit = Math.max(1, room);
  if (total <= Math.min(BADGE_CAP, fit)) return { shown: total, hidden: 0 };
  const shown = Math.min(BADGE_CAP, fit - 1);
  return { shown, hidden: total - shown };
}

// What the table reads for a card, worked out once per state object (the state is never changed in place), so a canvas that
// redraws on every game change asks the engine once for each card shown. `key` is the card, and the seat for numbers drawn against one.
const EFFECTS: StateMemo<Map<string, CardEffects>> = new WeakMap();
const SLOTS: StateMemo<Map<string, SlotNumbers>> = new WeakMap();

function cached<T>(memo: StateMemo<Map<string, T>>, game: ScenarioState, ctx: ReduceContext, key: string, build: () => T): T {
  const known = memoOf(memo, game, ctx, () => new Map<string, T>());
  if (known.has(key)) return known.get(key) as T;
  const built = build();
  known.set(key, built);
  return built;
}

// A constant record's modifier lasts while its source is in play, but the record says what the card prints: "while it is the active location" (05028:A:1). The engine reads the record's stat only; this is the wording.
function untilOf(ctx: ReduceContext, modifier: ScenarioState["modifiers"][number]): ModifierUntil {
  const written = modifier.origin ? effectById(ctx, modifier.origin)?.instructions.find((entry) => entry.verb === "ModifyStat" && entry.stat === modifier.stat) : undefined;
  return written?.verb === "ModifyStat" && written.until === "whileSourceActive" ? "whileSourceActive" : modifier.until;
}

/** The effects on one card in play now: changed numbers and "cannot"s. Empty for a card out of play or face down. */
export function cardEffects(game: ScenarioState, ctx: ReduceContext, cardId: string): CardEffects {
  return cached(EFFECTS, game, ctx, cardId, () => effectsOnCard(game, ctx, cardId));
}

function effectsOnCard(game: ScenarioState, ctx: ReduceContext, cardId: string): CardEffects {
  const card = game.cards[cardId];
  if (!card || !inPlay(card.zone) || card.face === "down") return { stats: [], flags: [] };
  const printed = printedOf(ctx.cards, card.code);
  const stats: StatBadge[] = [];
  for (const stat of statsOf(printed)) {
    // The base is the side the card shows: a Lost Island prints its own Threat and no quest points, so the real side's numbers are no change.
    const base = printedValue(printed, stat) == null ? null : printedStat(printed, stat, card.face);
    if (base == null) continue;
    const value = modifiedStat(game, card, stat, ctx.cards);
    if (value === base) continue;
    const behind = game.modifiers.filter((modifier) => modifier.stat === stat && heldBy(modifier, card, printed) && modifierActive(game, modifier));
    const lasting = behind.length > 0 && behind.every((modifier) => TEMPORARY.has(modifier.until));
    stats.push({ stat, icon: STAT_ICON[stat], word: STAT_WORD[stat], value, delta: value - base, lasting, floored: value === 0 && overshoots(behind, base) });
  }
  // A card engaged with each player is engaged, so "Cannot be engaged" would contradict it: its words say it (engagedWithAllWords). So does City Guard while its cost makes it considered engaged with a player: its chip and preview say it; with nobody engaged the badge shows.
  const engagedWithAll = flagged(game, cardId, "engagedWithAll") || (flagged(game, cardId, "engagedByCost") && consideredEngagedSeats(game, cardId, livingSeats(game)).length > 0);
  const flags = FLAGS.filter((entry) => flagged(game, cardId, entry.flag) && !(engagedWithAll && entry.flag === "cannotBeEngaged")).map((entry) => ({ ...entry, word: flagWord(entry.word, entry.flag === "nextAttackBonus" ? nextAttackBonus(game, cardId) : placedLimit(game, cardId, Number.POSITIVE_INFINITY)) }));
  return { stats, flags };
}

// The Attack the card holds for its next attack this phase, every effect together: the attack spends them all.
function nextAttackBonus(game: ScenarioState, cardId: string): number {
  return game.modifiers.reduce((total, modifier) => (modifier.stat === "nextAttackBonus" && modifier.instanceId === cardId && modifierActive(game, modifier) ? total + modifier.amount : total), 0);
}

// The effects that end on their own with a phase, a round or an attack.
const TEMPORARY: ReadonlySet<ModifierUntil> = new Set(["endOfPhase", "endOfRound", "endOfCombat", "endOfQuestPhase", "endOfAttack"]);


const NUMBER_WORD: Partial<Record<ModifierStat, string>> = { ...STAT_WORD };

/**
 * The effects on the card in words, each naming the card it comes from: "+1 Attack from Dagger of Westernesse, while it is in
 * play". For the preview. An effect that holds only against some enemies is named once its number shows on the card.
 */
export function effectLines(game: ScenarioState, ctx: ReduceContext, cardId: string, cardName: (id: string) => string): readonly string[] {
  const card = game.cards[cardId];
  if (!card) return [];
  const printed = printedOf(ctx.cards, card.code);
  const shown = cardEffects(game, ctx, cardId);
  const lines: string[] = [];
  const aflame = aflameTally(game, cardId, ctx);
  if (aflame && inPlay(card.zone)) lines.push(aflameLine(aflame));
  const burn = burnTally(game, cardId, ctx);
  if (burn) lines.push(burnLine(burn));
  // A card of a quest area says where it stands (dcce.stormcallers-area-stages, hrd.orcs-area), in the words of its area (words/area-words.ts).
  const kind = areaKind(game);
  const words = areaWordsOf(kind);
  const standing = areaRoleOf(game, cardId);
  if (standing === "apart") lines.push(words.apart);
  else if (standing === "together") lines.push(words.together);
  else if (standing === "stage") {
    const facts = stageFactsOf(game, questPointsOf(game, card, ctx.cards));
    if (facts) lines.push(...words.stageLines(facts));
  }
  for (const modifier of game.modifiers) {
    if (!heldBy(modifier, card, printed) || !modifierActive(game, modifier)) continue;
    const source = modifier.sourceId === cardId ? "its own text" : cardName(modifier.sourceId);
    const word = NUMBER_WORD[modifier.stat];
    if (word) {
      // A conditional modifier counts only when its number shows.
      if (modifier.when && !shown.stats.some((badge) => badge.stat === modifier.stat)) continue;
      // A modifier that takes the number past its floor of 0 says "is 0" ("Engagement cost is 0 from Ithilien Road"), not the -99 it is written as.
      const floored = !modifier.set && modifier.amount < 0 && shown.stats.some((badge) => badge.stat === modifier.stat && badge.floored);
      const amount = modifier.set ? `${word} is ${modifier.amount}` : floored ? `${word} is 0` : `${modifier.amount >= 0 ? "+" : ""}${modifier.amount} ${word}`;
      lines.push(`${amount} from ${source}, ${UNTIL[untilOf(ctx, modifier)]}`);
      continue;
    }
    const flag = FLAGS.find((entry) => entry.flag === modifier.stat);
    if (flag && modifier.amount > 0) lines.push(`${flagWord(flag.word, modifier.amount)}: ${source}, ${UNTIL[untilOf(ctx, modifier)]}`);
  }
  return lines;
}

// The active modifiers of a stat that reach a card in play (its own or its class's): the engine's own facts, whichever scenario's card made them.
function reaching(game: ScenarioState, ctx: ReduceContext, cardId: string, stat: ModifierStat): readonly ScenarioState["modifiers"][number][] {
  const card = game.cards[cardId];
  if (!card || !inPlay(card.zone) || card.face === "down" || !game.modifiers.some((modifier) => modifier.stat === stat)) return [];
  const printed = printedOf(ctx.cards, card.code);
  return game.modifiers.filter((modifier) => modifier.stat === stat && modifier.amount > 0 && modifierActive(game, modifier) && heldBy(modifier, card, printed));
}

// The cards behind those modifiers, each with how long, as effectLines words it: "Craft Remedy, while it is in play".
function barSources(game: ScenarioState, ctx: ReduceContext, modifiers: readonly ScenarioState["modifiers"][number][]): string {
  const words = modifiers.flatMap((modifier) => {
    const source = game.cards[modifier.sourceId];
    return source ? [`${printedOf(ctx.cards, source.code).name}, ${UNTIL[untilOf(ctx, modifier)]}`] : [];
  });
  return Array.from(new Set(words)).join("; ");
}

/** The pill on a card whose text box a `blankText` modifier blanks (Craft Remedy on a damaged character, Cold from Angmar, any scenario's), with the line its preview and the reader say, or null. */
export function blankMark(game: ScenarioState, ctx: ReduceContext, cardId: string): { word: string; speech: string } | null {
  const modifiers = reaching(game, ctx, cardId, "blankText");
  if (modifiers.length === 0) return null;
  const keeps: BlankKeeps = reaching(game, ctx, cardId, "blanksTraits").length > 0 ? "none" : keywordsKept(game, cardId, ctx.cards) ? "keywordsAndTraits" : "traits";
  return { word: BLANK_WORD, speech: blankWords(barSources(game, ctx, modifiers), keeps) };
}

/** The line in the preview of a card a `cannotReadyByPlayerCard` modifier bars from readying by player card effects (Find Water, and the other scenarios' bars), or null. */
export function noReadyLine(game: ScenarioState, ctx: ReduceContext, cardId: string): string | null {
  const modifiers = reaching(game, ctx, cardId, "cannotReadyByPlayerCard");
  return modifiers.length > 0 ? noReadyWords(barSources(game, ctx, modifiers)) : null;
}

// What a delayed effect will do, in words (rr.delayed-effects).
function delayedWords(instruction: Instruction): string {
  switch (instruction.verb) {
    case "ReturnToHand":
      return "returns to its owner's hand";
    case "ShuffleSelfIntoDeck":
      return "is shuffled into its owner's deck";
    case "EngageAll":
      return "each enemy in staging engages the first player";
    case "Discard":
      return "is discarded";
    case "ShuffleEncounterDiscard":
      return "the encounter discard pile is shuffled into the encounter deck";
    // A hero Send for Help (Tactics) puts into play leaves the game at the end of the round (11212:A:2).
    case "MoveCard":
      return instruction.to === "removed" ? "is removed from the game" : "its effect resolves";
    default:
      return "its effect resolves";
  }
}

// A delayed effect acts on its subject, or on its own source when it names none (rr.delayed-effects).
function actsOn(entry: ScenarioState["delayed"][number], cardId: string): boolean {
  return entry.subjectId === cardId || (entry.subjectId == null && entry.sourceId === cardId);
}

/** The delayed effects that will act on a card, in words: "At the end of this phase: returns to its owner's hand (Sneak Attack)". */
export function delayedLines(game: ScenarioState, cardId: string, cardName: (id: string) => string): readonly string[] {
  return game.delayed
    .filter((entry) => actsOn(entry, cardId))
    .map((entry) => {
      const when = entry.until === "endOfPhase" ? "At the end of this phase" : "At the end of the round";
      const what = entry.instructions.map((instruction) => delayedWords(instruction)).join(", then ");
      const source = entry.sourceId && entry.sourceId !== cardId ? ` (${cardName(entry.sourceId)})` : "";
      return `${when}: ${what}${source}`;
    });
}

/**
 * The engine's numbers the canvas draws on one card: the effects on it, its willpower while it is committed to the quest,
 * the quest points of a quest stage or an active location, the engagement cost of an enemy in staging against the shown
 * seat's threat (rr.engagement-check: whether the checks would engage it with that seat now), and whether a
 * delayed effect will act on it.
 */
export function slotNumbers(game: ScenarioState, ctx: ReduceContext, cardId: string, seat = 0): SlotNumbers {
  return cached(SLOTS, game, ctx, `${seat}:${cardId}`, () => numbersOnSlot(game, ctx, cardId, seat));
}

function numbersOnSlot(game: ScenarioState, ctx: ReduceContext, cardId: string, seat: number): SlotNumbers {
  const card = game.cards[cardId];
  const effects = cardEffects(game, ctx, cardId);
  // The Stormcaller's current quest stage wears the strip a quest card does (dcce.stormcallers-area).
  const questing = card != null && (alsoLocationOf(game, ctx, cardId) != null || stagedSideQuest(game, ctx, cardId) || card.zone === "questStage" || card.zone === "activeLocation" || card.zone === "secondActiveLocation" || areaRoleOf(game, cardId) === "stage");
  const enemy = card != null && card.zone === "staging" && card.face !== "down" && printedOf(ctx.cards, card.code).type === "enemy";
  const also = alsoLocationOf(game, ctx, cardId);
  const cost = enemy ? engagementCostOf(game, card, ctx.cards) : null;
  // A character committed to the quest, or an ally objective committed by its own text in the staging area (05025:A:1), shows the stat the quest counts (hon.battle, hon.siege).
  const committed = card != null && (card.committed || committedInStaging(game, cardId));
  const commitStat = committed ? questStatOf(game, cardId, ctx.cards) : "willpower";
  // A staged enemy's foot chip shows the engagement cost it has now, so a cost the effects took to 0 is not told a second time by a bare "0" among the number chips (the preview line still says "Engagement cost is 0").
  // A location that is also an enemy says its Attack, Defense and engagement cost on its own pill, so no chip repeats a change to one of them.
  const told = (badge: StatBadge): boolean => (also != null && (badge.stat === "attack" || badge.stat === "defense" || badge.stat === "engagementCost")) || (cost != null && badge.stat === "engagementCost" && badge.floored);
  const shown = cost == null && also == null ? effects : { ...effects, stats: effects.stats.filter((badge) => !told(badge)) };
  return {
    effects: shown,
    willpower: card != null && committed ? modifiedStat(game, card, commitStat, ctx.cards) : null,
    commitStat,
    // A stage that progress never defeats has no strip (objective.ts): "25 / 0" would read as a stage that should be won.
    questPoints: questing && !stormHidden(game, card) ? (card.zone === "questStage" ? stagePoints(game, card, ctx) : questPointsOf(game, card, ctx.cards)) : null,
    stageLoses: card != null && card.zone === "questStage" && stageDefeatLoses(ctx, card.code),
    engagement: cost != null ? { cost, engages: engagesAt(game, ctx).get(cardId) === seat } : null,
    delayed: game.delayed.some((entry) => actsOn(entry, cardId)),
    // The cards underneath The Havens Burn against the number that loses (11038:A:2); `loses` when one more card does.
    under: card != null && inPlay(card.zone) ? (underMark(burnTally(game, cardId, ctx)) ?? heldMark(game, ctx, cardId) ?? lootMark(game, ctx, cardId) ?? erelasLootMark(game, cardId) ?? poisonMark(game, ctx, cardId) ?? hobbitMark(game, ctx, cardId) ?? mirrorMark(game, cardId) ?? deepsMark(game, cardId) ?? nurnMark(game, ctx, cardId) ?? steedsMark(game, cardId) ?? gapMark(game, ctx, cardId)) : handHeldMark(game, cardId),
    // An Aflame location in play: its damage against the value that destroys it.
    fire: card != null && inPlay(card.zone) ? fireMark(aflameTally(game, cardId, ctx)) : null,
    // A Ship location while the stage that loses at a total Threat of 9 is in play: its Threat against that total (12041:B:2).
    loss: card != null && inPlay(card.zone) ? (shipLoss(game, ctx, cardId) ?? seizeMark(game, ctx, cardId)) : null,
    place: card?.zone === "staging" ? stagingPlace(game, cardId) : null,
    side: sideQuestMark(game, ctx, cardId),
    determined: determinedMark(game, ctx, cardId) ?? championMark(game, ctx, cardId) ?? valeShieldMark(game, cardId) ?? surpriseMark(game, cardId) ?? attackersMark(game, cardId) ?? blankMark(game, ctx, cardId),
    dead: deadSpeech(game, ctx.cards, cardId),
    // The engagement mark is not drawn for it: it would cover the progress in the strip, so the pill holds the cost.
    ...(also ? { also: { attack: also.attack, defense: also.defense, cost: also.cost, engages: cost != null && engagesAt(game, ctx).get(cardId) === seat, reach: also.reach } } : {}),
    combat: card != null ? combatNumber(game, ctx, card) : null,
    seat: stagedSeatChip(game, cardId) ?? heldSeatChip(game, cardId) ?? lootChip(game, cardId) ?? consideredChip(game, cardId) ?? guardedChip(game, ctx, cardId, (id) => printedOf(ctx.cards, game.cards[id]?.code ?? "").name),
  };
}

/**
 * The number a card brings to the enemy attacks (user request, 2026-11-01): an engaged enemy's attack, a character's defense in a
 * play area, with every effect on it counted (modifiedStat). Null outside the enemy attacks step and on any other card.
 */
function combatNumber(game: ScenarioState, ctx: ReduceContext, card: ScenarioState["cards"][string]): CombatNumber | null {
  if (game.mode !== "enemyAttacks" || card.face === "down") return null;
  const printed = printedOf(ctx.cards, card.code);
  if ((card.zone === "engaged" || (printed.alsoLocation === true && card.zone === "activeLocation")) && printed.type === "enemy") return { stat: "attack", value: modifiedStat(game, card, "attack", ctx.cards) };
  if ((card.zone === "heroes" || card.zone === "play") && printed.defense != null && (printed.type === "hero" || printed.type === "ally")) {
    return { stat: "defense", value: modifiedStat(game, card, "defense", ctx.cards) };
  }
  return null;
}

/** The pill at a card's foot in the enemy attacks step: an enemy's attack or a character's defense. */
export type CombatNumber = { stat: "attack" | "defense"; value: number };

// A location of the Island Map in the staging area: where it lies, and where the marker stands (the active location's cell), for the glyph on its card.
function stagingPlace(game: ScenarioState, cardId: string): PlaceMark | null {
  const island = islandOf(game);
  const at = island ? cellOf(island, cardId) : null;
  const marker = island && game.activeLocation ? cellOf(island, game.activeLocation) : null;
  return at && island ? { row: at.row, col: at.col, from: marker, ...(colsOf(island) === COLS ? {} : { cols: colsOf(island) }) } : null;
}

/** The pill on The Havens Burn: "2/5" (cards under it against the number that loses), threat red when the next card placed under it loses the game; `speech` is "2 under, lose at 5". `startAt`: a pill with no count stands at the card's left edge instead of centred, clear of the sphere glyph at a hero's foot (The Hobbit's poison and barrels). `clearName`: on a card turned sideways the pill stands at its far end, clear of the name (a character with poison). `belowName`: a counted pill on a card with nothing else at its foot stays below the last line of the name (a location with cards under it). `short`: the words drawn when `text` does not fit the card (a Camp's Warden name alone); the speech stays whole. `glyph`: the kind of a counted pill (a snowflake for Frostbite), drawn in place of the facedown-card glyph. `progress`: the pill is the card's progress (a Snowbank's "1/3"), so the card wears no progress token. */
export type UnderMark = { text: string; loses: boolean; speech: string; loot?: true; count?: number; countText?: string; clearName?: true; startAt?: true; belowName?: true; short?: string; glyph?: "frost"; progress?: true; snug?: true };

function underMark(tally: { count: number; limit: number } | null): UnderMark | null {
  return tally ? burnMark(tally) : null;
}

// Ill Tidings in a hand (07023:A:1): a card that cannot leave the hand wears the "held" pill the cards held under another do.
function handHeldMark(game: ScenarioState, cardId: string): UnderMark | null {
  return heldInHand(game, cardId) ? { ...ILL_TIDINGS_MARK, loses: false } : null;
}

// The Ship enemy Belfalas Islet holds out of play while it is the active location (12129:A:2) is the same night pill as the cards under The Havens Burn: "1 held", and the reader hears the enemy's name.
// The Captives of The Uruk-hai lying under To Isengard! or held by Grishnákh are counted the same way (families/captives): "2 held", and the reader hears each hero's name.
function heldMark(game: ScenarioState, ctx: ReduceContext, cardId: string): UnderMark | null {
  // The facedown underworld cards under a location of The Steward's Fear: "2 underworld", never which cards (06018:A:1); the encounter cards facedown under Seedy Tavern of Danger in Dorwinion: "2 facedown" (21047:A:3); the Warden and the Captive of a Camp of The Land of Sorrow (22121:A:1).
  // The allies facedown under Old Man Willow (307083:A:1).
  const willow = willowMark(game, ctx, cardId);
  if (willow) return willow;
  const stack = stackMark(game, cardId) ?? tavernMark(game, cardId) ?? campMark(game, ctx, cardId) ?? captiveMark(game, cardId);
  if (stack) return stack;
  // The enemy faceup under Narrow Alleyway in Escape from Umbar: "1 held", the enemy named to the reader (readouts/haradrim/umbar.ts).
  const alleyway = alleywayMark(game, ctx, cardId);
  if (alleyway) return alleyway;
  // The cards captured underneath a card in Escape from Mount Gram: "3 captured", with their owners spoken (readouts/gram.ts).
  // The ally The Lockholes holds in The Scouring of the Shire is told by name (readouts/standalone-scenarios/scouring.ts).
  const owners = capturedOwners(game, cardId);
  if (owners.length > 0) return capturedPill(owners, capturedAllies(game, ctx, cardId));
  // The player cards Carried Away, Necromancer's Pass and Nameless Thing hold faceup under them, and the cards Hidden Threat lays facedown under the main quest (readouts/standalone-scenarios/wizards-quest.ts): a card with both shows both.
  const facedown = aldburgHeldMark(game, ctx, cardId) ?? breeStashMark(game, ctx, cardId);
  if (facedown) return facedown;
  const kept = keptMark(game, ctx, cardId, isHeldFaceup);
  const hidden = hiddenMark(game, cardId);
  if (kept && hidden) return { text: `${kept.text} · ${hidden.text}`, loses: false, speech: `${kept.speech}. ${hidden.speech}`, count: kept.count + hidden.count };
  if (kept ?? hidden) return kept ?? hidden;
  // The objective allies of The Blood of Gondor lie under Captured!, in play and controlled by nobody: "2 held".
  const allies = alliesUnder(game, cardId);
  // The count lifts the pill clear of the quest points ("0 / 15") like the other held marks (underMarkBox).
  if (allies.length > 0) return { ...heldWords(allies.map((id) => printedOf(ctx.cards, game.cards[id]?.code ?? "").name)), count: allies.length };
  // Gríma, Mugash, In Need of Rest and the Keys of The Three Trials (cards/ring-maker/held-mark.ts).
  const ringMaker = ringMakerHeldMark(game, ctx, cardId);
  if (ringMaker) return ringMaker;
  const captives = captivesUnder(game, cardId);
  if (captives.length > 0) return heldWords(captives.map((id) => printedOf(ctx.cards, game.cards[id]?.code ?? "").name));
  const held = Object.values(game.cards).filter((other) => other.zone === "under" && other.host === cardId && game.sea?.held?.[other.id] != null);
  return held.length > 0 ? heldWords(held.map((other) => printedOf(ctx.cards, other.code).name)) : null;
}

// The Burglar's Turn (22024:B:2): the attachments a location guards as loot, "2 loot"; on the contract, the cards left in its
// controller's loot deck, "11 left". Only in a game that dealt a loot deck.
function lootMark(game: ScenarioState, ctx: ReduceContext, cardId: string): UnderMark | null {
  if (!game.lootDecks) return null;
  const card = game.cards[cardId];
  if (card && printedOf(ctx.cards, card.code).type === "contract") {
    // Only the contract whose player chose a loot deck: another seat's contract has none (its entry is an empty list).
    const seat = card.controller;
    const chose = seat != null && (game.lootPlan?.[seat]?.length ?? 0) > 0;
    return chose ? lootDeckWords(game.lootDecks[seat]?.length ?? 0) : null;
  }
  const guarded = lootUnder(game, cardId);
  return guarded.length > 0 ? lootGuardWords(guarded.map((id) => printedOf(ctx.cards, game.cards[id]?.code ?? "").name)) : null;
}

/** The mark on an Aflame location in play: "3/5" damage against its value, threat red when one more damage destroys it. */
export type FireMark = { text: string; danger: boolean };

function fireMark(tally: { value: number; damage: number } | null): FireMark | null {
  return tally ? aflameMark(tally) : null;
}

export type SlotNumbers = {
  effects: CardEffects;
  // The committed number, and the stat it is (Willpower unless the quest has Battle or Siege): its pill's icon.
  willpower: number | null;
  commitStat: "willpower" | "attack" | "defense";
  questPoints: number | null;
  // The current stage's defeat loses the game (The Wall is Breached!, 143075:B:3): its strip says so in threat red.
  stageLoses: boolean;
  engagement: { cost: number; engages: boolean } | null;
  delayed: boolean;
  under: UnderMark | null;
  fire: FireMark | null;
  loss: ShipLoss | null;
  // A location of the Island Map in the staging area: its place on the map and the marker's, drawn as the 5 × 3 glyph (island-place.ts).
  place: PlaceMark | null;
  // An encounter side quest in the staging area: the current-quest mark, and its damage against the number that loses the game (side-quest-mark.ts).
  side: SideQuestMark | null;
  // A hero or ally the Campaign Log marks determined, or that carries a Determination (determined-mark.ts): a small pill with the word, and what it means in the preview and to the reader.
  determined: DeterminedMark | null;
  // A facedown Reanimated Dead (The Dread Realm): what it is and whose card it is, drawn as the small mark on its back and said by the reader and the reader table (realm-preview.ts). Null on every other card.
  dead: string | null;
  // A location that is also an enemy (Secrets of the Old Forest): the numbers its printed card lacks. `engages`: staged, and the shown seat's threat would engage it.
  also?: { attack: number; defense: number; cost: number; engages: boolean; reach: string };
  // In the enemy attacks step: an engaged enemy's attack or a character's defense, drawn at the card's foot (combatNumber).
  combat: CombatNumber | null;
  // A hero lying in the staging area under no player's control, two-handed: whose it is, as a small chip ("P2") and the words the reader says (readouts/haradrim/staged.ts, stagedSeatChip).
  seat?: { chip: string; speech: string } | null;
};
