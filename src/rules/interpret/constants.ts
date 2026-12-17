// Rules: rr.constant-ability, rr.modifiers, rr.in-play-and-out-of-play (data/rules/entries.json).
import { beaconHeld } from "../families/eorl/beacon-held.ts";
import { isStatCondition, type Instruction, type ModifierStat, type PickSpec } from "../../catalog/boundary.ts";

import { resolveAmount } from "./amounts.ts";
import { gameReads } from "../core/game-reads.ts";

import { characters } from "../combat/combat.ts";
import { hasTrait } from "./conditions.ts";
import { widenCondition, widenedTrait } from "../families/alliance/widen.ts";
import { areaHeadOf, firstOfArea, sideOf } from "../families/breaking/areas.ts";
import { constantInstructions } from "./constant-records.ts";
import { attachedCount } from "../families/sidequests/contract.ts";
import { areaOf } from "../families/stormcaller/zone.ts";
import type { ReduceContext } from "./interpret.ts";
import { pickCandidates } from "./pick.ts";
import { cardTypeOf, isCharacterType, printedOf } from "../core/printed.ts";
import type { CardInstance, Modifier, ScenarioState } from "../core/state.ts";
import { inPlay, livingSeats, modifierActive } from "../core/state.ts";

// A constant effect is a rule that holds while its source is in play. The engine turns each ModifyStat
// instruction of one into records on the modifier list, so modifiedStat stays the only reader. The
// records are rebuilt from the effect list, so they follow the source and its conditions.

function cardsInPlay(state: ScenarioState): CardInstance[] {
  return Object.values(state.cards).filter((instance) => inPlay(instance.zone));
}

// Hobbit heroes the source's controller has.
function hobbitHeroes(state: ScenarioState, source: CardInstance, ctx: ReduceContext): number {
  const seat = sideOf(state, source) ?? state.firstPlayer;
  return (state.seats[seat]?.heroes ?? []).filter((id) => hasTrait(state, id, "Hobbit", ctx)).length;
}

function holders(state: ScenarioState, source: CardInstance, target: string | undefined, ctx: ReduceContext, trait?: string): string[] {
  const found = holdersOf(state, source, target, ctx);
  return trait == null ? found : found.filter((id) => hasTrait(state, id, trait, ctx));
}

function holdersOf(state: ScenarioState, source: CardInstance, target: string | undefined, ctx: ReduceContext): string[] {
  switch (target) {
    case "heroes":
      return cardsInPlay(state).filter((instance) => cardTypeOf(instance, printedOf(ctx.cards, instance.code)) === "hero").map((instance) => instance.id);
    case "hobbitCharacters":
      return cardsInPlay(state)
        .filter((instance) => (instance.zone === "heroes" || instance.zone === "play") && isCharacterType(printedOf(ctx.cards, instance.code)) && hasTrait(state, instance.id, "Hobbit", ctx))
        .map((instance) => instance.id);
    case "enemies":
      return cardsInPlay(state).filter((instance) => printedOf(ctx.cards, instance.code).type === "enemy").map((instance) => instance.id);
    case "host":
      return source.host ? [source.host] : [];
    // The quest card the players are on, for a constant on another card that changes it ("progress on the main quest is discarded instead", 18028:A:2).
    case "currentQuest":
      return state.questStage ? [state.questStage] : [];
    case "table":
      return ["table"];
    // The quest stage of the staging area the source lies in once stages are separate, the current quest before (Langflood River, 906604:A:1).
    case "areaStage": {
      const head = areaHeadOf(state, source.id);
      const stage = head != null ? state.seats[head]?.stage : state.questStage;
      return stage ? [stage] : [];
    }
    // The Stormcaller, wherever it stands: in its area, in the staging area or engaged (families/stormcaller/zone.ts).
    case "stormcaller": {
      const area = areaOf(state);
      return area ? [area.card] : [];
    }
    case "engagedSeat":
      return source.zone === "engaged" && source.controller != null ? [`seat:${source.controller}`] : [];
    // "characters that player controls" for the player the source is engaged with (141050:A:2).
    case "engagedSeatCharacters":
      return source.zone === "engaged" && source.controller != null ? characters(state, source.controller, ctx.cards) : [];
    case "allies":
      return cardsInPlay(state).filter((instance) => cardTypeOf(instance, printedOf(ctx.cards, instance.code)) === "ally").map((instance) => instance.id);
    case "eachSeat":
      return livingSeats(state).map((seat) => `seat:${seat}`);
    // The source controller's seat ("You draw 1 additional card during the resource phase").
    case "actorSeat":
      return [`seat:${sideOf(state, source) ?? state.firstPlayer}`];
    default:
      return [source.id];
  }
}

// The holders a constant names by filter, from its controller's side ("Each Outlands character you control"). A player card's
// constant does not reach a card immune to player card effects (mec109.immune-to-player-card-effects).
function matching(state: ScenarioState, source: CardInstance, filter: PickSpec, ctx: ReduceContext): string[] {
  // "At this stage" for a card in a staging area: the area it lies in, not its controller's (Western Emyn Muil, 906605:A:1).
  const head = (filter.atStage || filter.atSourceStage) && state.separate ? areaHeadOf(state, source.id) : null;
  // A stage with no player (its area is addressed past the seats) has no character to hold the modifier.
  if (head != null && head >= state.seatCount) return [];
  return pickCandidates(state, filter, head != null ? firstOfArea(state, head) : (sideOf(state, source) ?? state.firstPlayer), [], source.id, ctx);
}

// A constant set ("Reduce attached hero's Willpower, Attack, and Defense to 0", 141055:A:2) is a set modifier (rr.modifiers).
function setRecord(state: ScenarioState, source: CardInstance, effectId: string, instruction: Extract<Instruction, { verb: "SetStat" }>, ctx: ReduceContext): Modifier[] {
  return holders(state, source, instruction.target, ctx).map((holder) => ({
    instanceId: holder,
    sourceId: source.id,
    stat: instruction.stat,
    amount: instruction.value,
    until: "whileSourceInPlay",
    origin: effectId,
    set: true,
  }));
}

// A location that gives the quest Siege or Battle "while it is the active location" (06100:A:1, 06101:A:1) holds the keyword only while it is an active location. Only the two keyword stats read the record's `until` here: every other constant keeps the modifier for as long as its source is in play.
function keywordWhileActive(instruction: Extract<Instruction, { verb: "ModifyStat" }>): boolean {
  return instruction.until === "whileSourceActive" && (instruction.stat === "siege" || instruction.stat === "battle");
}

function wanted(state: ScenarioState, ctx: ReduceContext): Modifier[] {
  const found: Modifier[] = [];
  // The records of a "does not stack" ModifyStat that a copy already gave (the oldest copy gives it).
  const given = new Set<string>();
  for (const { source, effect, instruction } of constantInstructions(state, ctx)) {
    if (instruction.verb === "SetStat") found.push(...setRecord(state, source, effect.id, instruction, ctx));
    if (instruction.verb !== "ModifyStat") continue;
    if (instruction.doesNotStack) {
      const key = `${effect.id}:${effect.instructions.indexOf(instruction)}`;
      if (given.has(key)) continue;
      given.add(key);
    }
    // "for each Hobbit hero you control", "for each enemy engaged with you" are counted here, each time the records are rebuilt.
    const seat = sideOf(state, source) ?? state.firstPlayer;
    const base = resolveAmount(state, instruction.amount, { actor: seat, sourceId: source.id }, ctx);
    const read = instruction.per === "hobbitHero" ? base * hobbitHeroes(state, source, ctx) : base;
    const amount = instruction.subtract ? -read : read;
    if (amount === 0) continue;
    const named = instruction.holders ? matching(state, source, instruction.holders, ctx) : holders(state, source, instruction.target, ctx, widenedTrait(state, source.id, instruction.trait));
    for (const holder of named) {
      // "+1 Willpower for each restricted attachment on it": the amount times the matching cards attached to the holder.
      const factor = instruction.eachAttached ? attachedCount(state, holder, instruction.eachAttached, source.id, ctx) : instruction.eachResource ? (state.cards[holder]?.resources ?? 0) : 1;
      if (factor === 0) continue;
      found.push({
        instanceId: holder,
        sourceId: source.id,
        stat: instruction.stat,
        amount: amount * factor,
        until: source.zone === "victory" ? "whileSourceInVictory" : keywordWhileActive(instruction) ? "whileSourceActive" : "whileSourceInPlay",
        origin: effect.id,
        ...(instruction.per === "committed" || instruction.per === "ally" ? { per: instruction.per } : {}),
        ...(isStatCondition(instruction.when) ? { when: widenCondition(state, instruction.when, source.id) } : {}),
      });
    }
  }
  // A game with a record that reads a per-round cap on the quest notes every placement, so progress placed before the card that holds the cap arrives counts against it.
  if (gameReads(state, ctx, '"stat":"questProgressCap"')) found.push({ instanceId: "table", sourceId: "table", stat: "trackQuestPlaced", amount: 1, until: "endOfGame", origin: "questProgressCap" });
  return found;
}

// Field by field, as the records are plain data. A `when` condition comes from the effect record, so the same record gives the
// same object; only a different one is compared in depth.
function sameModifiers(left: readonly Modifier[], right: readonly Modifier[]): boolean {
  if (left.length !== right.length) return false;
  return left.every((a, index) => {
    const b = right[index]!;
    return (
      a.instanceId === b.instanceId &&
      a.sourceId === b.sourceId &&
      a.stat === b.stat &&
      a.amount === b.amount &&
      a.until === b.until &&
      a.origin === b.origin &&
      a.per === b.per &&
      a.seat === b.seat &&
      a.against === b.against &&
      a.set === b.set &&
      (a.when === b.when || JSON.stringify(a.when) === JSON.stringify(b.when))
    );
  });
}

// A constant can depend on what another constant gives (a +1 hit point for a host with Sentinel that Armor grants), and `wanted` reads
// the modifiers already in the state. So the records are rebuilt until a pass changes nothing, at most MAX_PASSES times. Constants that
// keep switching each other never settle: that is a state the engine cannot continue from, so `failure` is set and reduce refuses the intent.
const MAX_PASSES = 8;
export const UNSETTLED_CONSTANTS = `Constant effects did not settle after ${MAX_PASSES} passes`;

export function syncConstants(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  let next = state;
  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    const current = next.modifiers.filter((modifier) => modifier.origin != null);
    if (current.length === 0 && !ctx.effects.some((effect) => effect.timing === "constant")) return next;
    const desired = wanted(next, ctx);
    if (sameModifiers(current, desired)) return next;
    next = { ...next, modifiers: [...next.modifiers.filter((modifier) => modifier.origin == null), ...desired] };
  }
  return { ...next, failure: UNSETTLED_CONSTANTS };
}

// A constant victory condition ("If there are no Nazgûl enemies in play, the players win the game", 141027:B:1) ends the
// game as soon as it is met (rr.winning-the-game). It is read once no effect is resolving, so a stage whose When Revealed
// puts the enemies out is not won before they arrive. An open window closes: the resolution asks next.
export function constantWin(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (state.stageCleared || state.lost || state.failure || state.stack.length > 0 || beaconHeld(state)) return state;
  if (!ctx.effects.some((effect) => effect.timing === "constant" && effect.instructions.some((instruction) => instruction.verb === "WinGame" || instruction.verb === "LoseGame"))) return state;
  for (const { source, instruction } of constantInstructions(state, ctx)) {
    if (instruction.verb === "WinGame") return { ...state, stageCleared: true, window: null, pendingAttack: null };
    // A constant that loses the game while it holds ("If Torture Chamber has 4 or more resource tokens on it, ... the players have lost the
    // game", 900305:A:1).
    if (instruction.verb === "LoseGame") return { ...state, lost: true, lossReason: instruction.reason ?? `${printedOf(ctx.cards, source.code).name}: the players lost`, window: null, pendingAttack: null };
  }
  return state;
}

export type HoldCounts = { committed: number; ally: number };

// A Hide number held by the table or by one seat. `per` modifiers count once for each committed character or ally.
export function heldStat(state: ScenarioState, seat: number, stat: ModifierStat, counts: HoldCounts): number {
  let total = 0;
  for (const modifier of state.modifiers) {
    if (modifier.stat !== stat || !modifierActive(state, modifier)) continue;
    if (modifier.instanceId !== "table" && modifier.instanceId !== `seat:${seat}`) continue;
    total += modifier.amount * (modifier.per === "committed" ? counts.committed : modifier.per === "ally" ? counts.ally : 1);
  }
  return total;
}

export const NO_COUNTS: HoldCounts = { committed: 0, ally: 0 };

// An enemy that cannot attack one seat for now.
export function attackBarred(state: ScenarioState, enemyId: string, seat: number): boolean {
  return state.modifiers.some(
    (modifier) =>
      modifier.stat === "cannotAttack" &&
      modifier.instanceId === enemyId &&
      (modifier.seat == null || modifier.seat === seat) &&
      modifierActive(state, modifier),
  );
}
