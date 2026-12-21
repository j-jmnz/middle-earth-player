// Rules: alep.the-mirror-of-galadriel-earning-a-boon, alep.the-mirror-of-galadriel-mirror-log, alep.the-mirror-of-galadriel-2-set-2 (data/rules/entries.json); ledger lines 505005:B:1, 505006:B:2, 505007:B:3, 506080:A:1.
// The boons of The Mirror of Galadriel: every copy is set aside at stage 1B; "when a player earns a boon, they choose a set-aside boon and put it into play, then record it in their own Mirror log", and
// "each player may put any number of boons from their Mirror log into play". A boon earned in a lost game stays in the log (agent recommendation, docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md).
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { compareIds } from "../../../core/compare.ts";
import { printedOf } from "../../../core/printed.ts";
import { drawRandomSetAside } from "../../../core/set-aside-draw.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlay, updateCard } from "../../../core/state.ts";
import { spawn } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { effectData } from "../../encounter/moves.ts";
import { playPlaces, putOn } from "../../attachments/play.ts";
import { canEnter, enterPlay } from "../../play/enter.ts";
import { queueFront } from "../../play/refs.ts";
import type { Focus } from "../../index.ts";
import { mirrorOf } from "./types.ts";

/** The boons of the box and of Set 2 with the copies each prints (the load list of Q99.20, data/cards quantity): 505009 to 505018 and 506063 to 506067. */
export const BOON_COPIES: Readonly<Record<string, number>> = {
  "505009": 1, "505010": 2, "505011": 5, "505012": 2, "505013": 2, "505014": 2, "505015": 3, "505016": 2, "505017": 4, "505018": 1,
  "506063": 4, "506064": 2, "506065": 4, "506066": 1, "506067": 4,
};

/** Whether the card is one of the boons of the box (a code of `BOON_COPIES`). */
export const isBoon = (state: ScenarioState, id: string): boolean => BOON_COPIES[state.cards[id]?.code ?? ""] != null;

/** SetAsideBoons: "set aside, out of play, each Tier 1 and Tier 2 boon" (505005:B:1): every copy of every boon the game knows, facedown. A boon the catalog does not hold is skipped. */
export function setAsideBoons(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  let next = state;
  for (const [code, copies] of Object.entries(BOON_COPIES)) {
    if (!ctx.cards.has(code)) continue;
    for (let copy = 0; copy < copies; copy += 1) next = spawn(next, code, { zone: "setAside" }, "down").state;
  }
  return next;
}

/** The boons the seat has earned, one code for each copy. */
export const logOf = (state: ScenarioState, seat: number): readonly string[] => state.mirror?.log?.[seat] ?? [];

function record(state: ScenarioState, seat: number, code: string): ScenarioState {
  const held = state.mirror?.log ?? [];
  const log = Array.from({ length: Math.max(held.length, seat + 1) }, (_, at) => (at === seat ? [...(held[at] ?? []), code] : (held[at] ?? [])));
  return { ...state, mirror: { ...mirrorOf(state), log } };
}

// The set-aside copies of the tiers named, one id for each code (the player chooses a boon, not a copy).
function offered(state: ScenarioState, tiers: readonly string[], ctx: ReduceContext, only?: readonly string[]): string[] {
  const seen = new Set<string>();
  return state.setAside
    .filter((id) => isBoon(state, id) && printedOf(ctx.cards, state.cards[id]?.code ?? "").traits.some((trait) => tiers.includes(trait)) && (only == null || only.includes(state.cards[id]?.code ?? "")))
    .sort(compareIds)
    .filter((id) => {
      const code = state.cards[id]?.code ?? "";
      if (seen.has(code)) return false;
      seen.add(code);
      return true;
    });
}

// The boon goes into play for the seat: an ally enters its play area, any other boon attaches where its "Attach to" line allows (a hero, or the play area). It stays the seat's card.
function intoPlayInstruction(id: string): InstructionOf<"PutBoonIntoPlay"> {
  return { verb: "PutBoonIntoPlay", id };
}

/**
 * EarnMirrorBoon: the acting player earns one set-aside boon of the tiers: a random one (`random`), or one they choose. The copy goes to their Mirror log, then into play (PutBoonIntoPlay).
 * With none set aside nothing is earned. The choice is of a boon, so a title with several copies is one option.
 */
export function earnMirrorBoon(state: ScenarioState, instruction: InstructionOf<"EarnMirrorBoon">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const options = offered(state, instruction.tiers, ctx);
  if (options.length === 0) return state;
  let id: string | undefined;
  let seeded = state;
  if (instruction.random) {
    id = drawRandomSetAside(state, (candidate) => options.some((option) => state.cards[option]?.code === state.cards[candidate]?.code));
    seeded = { ...state, seedCursor: state.seedCursor + 1 };
  } else if (focus.chosen != null && options.includes(focus.chosen)) id = focus.chosen;
  else if (options.length === 1) id = options[0];
  else return effectData(state) ? askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options) : state;
  const card = id ? seeded.cards[id] : undefined;
  if (!id || !card) return state;
  return queueFront(record(seeded, focus.seat, card.code), [{ instruction: intoPlayInstruction(id), seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }]);
}

/** The boons of the log that the seat has not put into play yet, one code for each copy left: the log less the boon copies the seat owns outside the set-aside area. */
export function unplacedBoons(state: ScenarioState, seat: number): string[] {
  const left = [...logOf(state, seat)];
  for (const card of Object.values(state.cards)) {
    if (card.zone === "setAside" || card.owner !== seat || BOON_COPIES[card.code] == null) continue;
    const at = left.indexOf(card.code);
    if (at >= 0) left.splice(at, 1);
  }
  return left;
}

/**
 * PutLogBoonsIntoPlay: "each player may put any number of boons from their Mirror log into play" (505005:B:1). The acting player picks a boon of their log that is set aside, or none; the boon goes into play and the question comes again.
 */
export function putLogBoonsIntoPlay(state: ScenarioState, instruction: InstructionOf<"PutLogBoonsIntoPlay">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const options = offered(state, ["Tier 1", "Tier 2"], ctx, unplacedBoons(state, focus.seat));
  if (options.length === 0 || focus.chosen === "none") return state;
  const chosen = focus.chosen != null && options.includes(focus.chosen) ? focus.chosen : undefined;
  if (chosen == null) return effectData(state) ? askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, [...options, "none"]) : state;
  const cause = currentCause(steps, UNATTRIBUTED);
  return queueFront(state, [
    { instruction: intoPlayInstruction(chosen), seat: focus.seat, chosen: null, cause },
    { instruction, seat: focus.seat, chosen: null, cause },
  ]);
}

/**
 * PutBoonIntoPlay: the boon enters play under the acting player and becomes theirs: an ally enters its play area, any other boon attaches to a hero the player chooses (or to their play area).
 * A boon with no place to go stays set aside (it is still in the log).
 */
export function putBoonIntoPlay(state: ScenarioState, instruction: InstructionOf<"PutBoonIntoPlay">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const card = state.cards[instruction.id];
  if (!card || inPlay(card.zone)) return state;
  const seat = focus.seat;
  const owned = updateCard(state, card.id, { owner: seat, controller: null, face: "up" });
  if (printedOf(ctx.cards, card.code).health != null) {
    if (!canEnter(owned, card.id, ctx)) return state;
    return enterPlay(owned, card.id, seat, {}, focus, ctx, steps);
  }
  const hosts = playPlaces(owned, seat, card.code, ctx, { byEffect: true, cardId: card.id, guarded: false });
  if (hosts.length === 0) return state;
  const host = focus.chosen != null && hosts.includes(focus.chosen) ? focus.chosen : hosts.length === 1 ? hosts[0] : undefined;
  if (host == null) return effectData(state) ? askTarget(owned, { instruction, seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, hosts) : state;
  return putOn(owned, card.id, host, seat, ctx, steps);
}
