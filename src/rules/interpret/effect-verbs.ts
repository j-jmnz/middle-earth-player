import type { Effect, Instruction, InstructionOf } from "../../catalog/boundary.ts";

import { redirectProgress } from "../families/quest/blizzard.ts";
import { placeBeforeActive } from "../families/attachments/before-active.ts";
import { progressToQuest, sendsProgressToQuest } from "../families/quest/doors.ts";
import { holdPlacement, holdsProgress } from "../families/long-dark/hold.ts";
import { effectProgressBarredOn } from "../families/quest/effect-progress.ts";
import { noteBarred, playerProgressBarredOn } from "../families/pelargir/progress-bar.ts";
import { frameScope, resolveAmount } from "./amounts.ts";
import { hasTrait } from "./conditions.ts";
import type { EngineStep } from "../core/intents.ts";
import { drawMany, type ReduceContext } from "./interpret.ts";
import { consideredEngagedSeats, engagedSeat } from "../core/engaged.ts";
import { destroyCard, playerCardEffectCanChoose } from "../core/keywords.ts";
import { activeOf, stagingOf } from "../families/breaking/areas.ts";
import { cancelAttack } from "../families/defense/defenders.ts";
import { isSideQuestType, printedOf, hasType } from "../core/printed.ts";
import { questPointsOf } from "../quest/quest.ts";
import { notePlaced, progressRoom, reducedProgress } from "../families/south/locations.ts";
import { announceExplored } from "../quest/stage-reveal.ts";
import type { ScenarioState } from "../core/state.ts";
import { inPlay, livingSeats, updateCard } from "../core/state.ts";
import { currentCause, UNATTRIBUTED } from "../core/cause.ts";
import { lastPicked, readyCard, seatOf } from "./player-verbs.ts";
import { patchTop, topFrame } from "../windows/windows.ts";
import { exploring } from "../families/island/map.ts";
import { gameReadsOnTrigger } from "../core/game-reads.ts";
import { playerSource } from "../families/quest/threat.ts";

export type TargetVerb = InstructionOf<"ReadyHero" | "BarAttack" | "PlaceProgressOnLocation">;

export function isTargetVerb(instruction: Instruction): instruction is TargetVerb {
  return instruction.verb === "ReadyHero" || instruction.verb === "BarAttack" || instruction.verb === "PlaceProgressOnLocation";
}

// One card per Hobbit hero (or whatever trait is named) the seat controls, or one card with no trait.
export function drawVerb(
  state: ScenarioState,
  instruction: Extract<Instruction, { verb: "Draw" }>,
  seat: number,
  ctx: ReduceContext,
  steps: EngineStep[],
): ScenarioState {
  const data = topFrame(state)?.data;
  const target =
    instruction.who === "picked"
      ? seatOf(lastPicked(state))
      : instruction.who === "eventSeat"
        ? data?.kind === "effect"
          ? (data.eventSeat ?? null)
          : null
        : instruction.who === "firstPlayer"
          ? state.firstPlayer
          : seat;
  if (target == null) return state;
  const trait = instruction.perHero;
  const amount = instruction.amount == null ? 1 : resolveAmount(state, instruction.amount, frameScope(state, seat, topFrame(state)?.cardId ?? null), ctx);
  const count = (trait == null ? 1 : (state.seats[target]?.heroes ?? []).filter((id) => hasTrait(state, id, trait, ctx)).length) * amount;
  const drawn = drawMany(state, target, count, steps, UNATTRIBUTED, ctx, instruction.from === "bottom", playerSource(state, topFrame(state)?.cardId ?? null, ctx));
  // The effect notes that a card was drawn, for "Then" text that follows it (the `drew` condition, rr.then), in a game whose records read it. A card is drawn when it leaves the deck,
  // so a drawn card that goes straight into play (a hero shuffled into the deck, families/deck/hero.ts) counts, though the hand does not grow.
  const gained = (state.seats[target]?.deck.length ?? 0) - (drawn.seats[target]?.deck.length ?? 0);
  if (data?.kind !== "effect" || !readsThen(ctx)) return drawn;
  // A draw that found fewer cards than it named is not resolved in full, so what follows "then" is not attempted (the `thenResolves` condition).
  // The mark follows the last Draw: a player whose draw found no card does not read an earlier player's (the Mirror's Dunlendings from the South, 506085:A:1).
  const noted = patchTop(drawn, { data: { ...data, drew: gained > 0 } });
  return count > gained ? markShort(noted, ctx) : noted;
}

// The running effect did not resolve in full (a draw, a discard or a ready that fell short), so what follows "then" is not attempted (the `thenResolves` condition, rr.then). Only a game whose records
// read it keeps the mark.
export function markShort(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const data = topFrame(state)?.data;
  return data?.kind === "effect" && readsThen(ctx) ? patchTop(state, { data: { ...data, short: true } }) : state;
}

const READS_THEN = new WeakMap<readonly Effect[], boolean>();

// Whether any record of the list holds the `drew` condition (04097:A:1 does, The Long Dark's) or the `thenResolves` one (04108:A:1, 06141:A:1); the list is never changed, so it is read once.
export function readsThen(ctx: ReduceContext): boolean {
  let reads = READS_THEN.get(ctx.effects);
  if (reads === undefined) {
    const text = JSON.stringify(ctx.effects);
    reads = text.includes('"kind":"drew"') || text.includes('"kind":"thenResolves"');
    READS_THEN.set(ctx.effects, reads);
  }
  return reads;
}

// The cards a player may pick for the verb.
export function targetCandidates(state: ScenarioState, instruction: TargetVerb, seat: number, ctx: ReduceContext): string[] {
  switch (instruction.verb) {
    case "ReadyHero":
      return (state.seats[seat]?.heroes ?? []).filter((id) => state.cards[id]?.exhausted === true);
    case "BarAttack": {
      const seats = instruction.scope === "any" ? livingSeats(state) : [seat];
      const engaged = seats.flatMap((index) => state.seats[index]?.engaged ?? []);
      // An enemy in the staging area, or an active location that is also an enemy, counts while it is considered engaged with one of those players (Durin's Bane for Feint, FAQ 1.50; docs/brief.md, Considered to be engaged).
      const inPlace = [...state.staging, state.activeLocation, state.secondActiveLocation].filter((id): id is string => id != null);
      const considered = inPlace.filter((id) => consideredEngagedSeats(state, id, seats).length > 0);
      // A shadow card that attacks as an enemy (Wolf Rider, 01081:A:2) is neither engaged nor in the staging area while it does (FAQ 3.066).
      const shadowAttacker = state.pendingAttack?.shadowAttack === true ? state.pendingAttack.enemyId : null;
      // Every card with this verb is a player's, so an enemy immune to player card effects is never chosen (rr.immune).
      return [...engaged, ...considered].filter((id) => {
        if (id === shadowAttacker) return false;
        const printed = printedOf(ctx.cards, state.cards[id]?.code ?? "");
        return printed.type === "enemy" && playerCardEffectCanChoose(printed, state, id);
      });
    }
    case "PlaceProgressOnLocation": {
      // The seat's own active location and staging area once stages are separate.
      const active = activeOf(state, seat);
      const open = [...(active ? [active] : []), ...stagingOf(state, seat)];
      return open.filter((id) => {
        const printed = printedOf(ctx.cards, state.cards[id]?.code ?? "");
        return hasType(printed, "location") && !printed.isUnique;
      });
    }
    default:
      return [];
  }
}

/** The players a card like Feint can protect from the enemy ("That enemy cannot attack that player", 01034:A:1): the one it is engaged with, or each one it is considered engaged with. */
export function protectableSeats(state: ScenarioState, id: string): number[] {
  const engaged = engagedSeat(state, id);
  return engaged != null ? [engaged] : consideredEngagedSeats(state, id, livingSeats(state));
}

export function applyTargetVerb(
  state: ScenarioState,
  instruction: TargetVerb,
  id: string | undefined,
  sourceId: string | null,
  seat: number,
  ctx: ReduceContext,
  steps: EngineStep[],
): ScenarioState {
  if (!id || !state.cards[id]) return state;
  switch (instruction.verb) {
    case "ReadyHero":
      return readyCard(state, id, playerSource(state, sourceId, ctx), ctx.cards);
    case "BarAttack": {
      // With `enemy` set the player was asked for, and `seat` is the answer (effect-targeted.ts).
      const barred = instruction.scope === "any" && instruction.enemy == null ? (protectableSeats(state, id)[0] ?? seat) : seat;
      if (!sourceId) return state;
      const next: ScenarioState = { ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId, stat: "cannotAttack", amount: 1, until: instruction.until ?? "endOfRound", seat: barred }] };
      // The bar stops an attack that has not started: one under way (rr.step-6-4b) goes on (FAQ 2.08), and the bar holds for a later or additional one.
      // Mr. Underhill alone (`endsAttack`, 141017:A:3) also ends an attack under way before its damage is dealt, as a canceled one ends: after a
      // failed Hide test it is his only window (user decision, 2026-12-31; brief, Keywords implemented once).
      const attack = state.pendingAttack;
      return instruction.endsAttack === true && attack?.enemyId === id && attack.seat === barred && !attack.damaged ? cancelAttack(next) : next;
    }
    case "PlaceProgressOnLocation":
      return placeProgress(state, id, instruction.perPlayer * livingSeats(state).length, ctx, steps, undefined, false, playerSource(state, sourceId, ctx));
    default:
      return state;
  }
}

// The seat to stamp on the progress a player card's effect places: only in a game with a card that hears which player placed it (19102:A:2), so every other game's steps are unchanged.
export function progressPlacer(state: ScenarioState, ctx: ReduceContext, seat: number, sourceId: string | null): number | undefined {
  return playerSource(state, sourceId, ctx) && gameReadsOnTrigger(state, ctx, "progressPlaced", '"eventSeat"') ? seat : undefined;
}

// Progress on a location in play. A location that is full is explored and leaves play. `placedBy` is the player whose card effect placed it (progressPlacer); `byPlayerCard`: a player card's effect places it (the bar of 06091:B:1, families/pelargir/progress-bar.ts).
export function placeProgress(state: ScenarioState, id: string, amount: number, ctx: ReduceContext, steps: EngineStep[], placedBy?: number, held = false, byPlayerCard = false): ScenarioState {
  const location = state.cards[id];
  if (!location || effectProgressBarredOn(state, id)) return state;
  if (playerProgressBarredOn(state, id, byPlayerCard)) {
    noteBarred(steps, id);
    return state;
  }
  // Shared engine: a location may take the progress headed for an active location first (08052:A:3, 310103:A:1; families/attachments/before-active.ts).
  if ((id === state.activeLocation || id === state.secondActiveLocation) && !held) {
    ({ state, remaining: amount } = placeBeforeActive(state, amount, ctx.cards, steps, "location"));
    if (amount <= 0) return state;
  }
  // "Progress that would be placed on Doors of Durin is instead placed on the current quest card" (04065:A:1, families/quest/doors.ts).
  if (sendsProgressToQuest(state, id)) return progressToQuest(state, amount, ctx, steps);
  // "Before placing progress tokens on Twisting Passage" (04092:A:1, families/long-dark/hold.ts): the placement waits for the location's Forced effect, which places what is let through with `held`.
  if (!held && holdsProgress(state, id)) return holdPlacement(state, id, Math.min(reducedProgress(state, id, amount), progressRoom(state, id, ctx.cards)));
  const points = questPointsOf(state, location, ctx.cards);
  // What a gate or a cap leaves out (Doors of Durin, Snowdrifts; families/south/locations.ts).
  const wanted = Math.min(reducedProgress(state, id, amount), progressRoom(state, id, ctx.cards));
  if (wanted <= 0) return state;
  // A Blinding Blizzard in the staging area takes the progress a Snow location would (families/quest/blizzard.ts, 901307:A:2).
  const redirected = redirectProgress(state, id, wanted, ctx.cards, steps);
  const placed = redirected.remaining;
  if (placed <= 0) return redirected.state;
  steps.push({ kind: "progress", targetId: id, amount: placed, cause: currentCause(steps, UNATTRIBUTED), ...(placedBy != null ? { seat: placedBy } : {}) });
  const next = notePlaced(updateCard(redirected.state, id, { progress: location.progress + placed }), id, placed, ctx.cards);
  // A side quest that is full is no location to explore: the settle sweep defeats it (families/wilderland/night.ts defeatFullSideQuests), so its Forced "when this quest is defeated" effects run, whichever effect placed the progress.
  if (isSideQuestType(printedOf(ctx.cards, location.code).type)) return next;
  // Under Exploration a location with progress equal to its quest points is not explored; it remains in play (dcce.exploration).
  if (points == null || location.progress + placed < points || exploring(next)) return next;
  const explored = destroyCard(next, id, ctx.cards, steps, true);
  // A location that stayed in play (held in the staging area) did not leave: nothing is announced.
  return inPlay(explored.cards[id]?.zone ?? "discard") ? explored : announceExplored(explored, id, ctx, steps);
}
