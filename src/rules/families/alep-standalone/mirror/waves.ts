// Rules: alep.faq-the-mirror-of-galadriel-decks, alep.faq-the-mirror-of-galadriel-decks (data/rules/entries.json); ledger lines 505021:A:1, 505006:A:1, 505007:A:1, 505019:A:2. The Wave 1, Wave 2 and Villain decks: built from the collection by a Wave objective's Setup,
// made the current deck by the stage that reveals the wave, revealed from at the beginning of the staging step and shuffled into the encounter deck at the next stage. A card of a wave deck that leaves play goes to the encounter discard pile.
import type { Instruction, InstructionOf } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { pileOf, shufflePile, topOf, withPile } from "../../../core/piles.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flagged, updateCard } from "../../../core/state.ts";
import { moveCard, moveToEncounterDeckDown, spawn } from "../../../core/zones.ts";
import { engageWith } from "../../../quest/quest.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { shuffleEncounterDeck } from "../../../interpret/verbs.ts";
import { startReveal } from "../../../windows/frames.ts";
import { queueFront } from "../../play/refs.ts";
import type { Focus } from "../../index.ts";
import { mirrorActiveOf, mirrorEngageBarred } from "./active.ts";
import { mirrorOf, WAVE_ZONES, type Module, type WaveName } from "./types.ts";

const MODULE_OF: Readonly<Record<WaveName, Module>> = { wave1: "wave1", wave2: "wave2", villain: "villain" };

/** BuildWaveDeck: the cards named are made, shuffled into the deck of the wave, the `aside` ones set aside and the `bottom` ones put under the deck; the source objective is set aside showing side B. */
export function buildWaveDeck(state: ScenarioState, instruction: InstructionOf<"BuildWaveDeck">, focus: Focus): ScenarioState {
  const zone = WAVE_ZONES[instruction.wave];
  let next = withPile(state, zone, []);
  const make = (current: ScenarioState, code: string, where: "wave" | "setAside"): ScenarioState => {
    const made = spawn(current, code, where === "wave" ? { zone } : { zone: "setAside" }, "down");
    return updateCard(made.state, made.id, { face: "down", controller: null });
  };
  for (const code of instruction.codes) next = make(next, code, "wave");
  next = shufflePile(next, zone);
  for (const code of instruction.bottom ?? []) next = make(next, code, "wave");
  for (const code of instruction.aside ?? []) next = make(next, code, "setAside");
  const source = focus.sourceId;
  return source && next.cards[source] ? updateCard(moveCard(next, source, { zone: "setAside" }), source, { face: "B", controller: null }) : next;
}

/** RevealWaveObjective: the first player reveals the set-aside objective of the wave, side B up. Nothing when none was chosen. */
export function revealWaveObjective(state: ScenarioState, instruction: InstructionOf<"RevealWaveObjective">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const module = mirrorOf(state).modules[MODULE_OF[instruction.wave]];
  // The Villain objective lies in the staging area (its Setup flipped it there): "the set-aside Villain card" is the enemy it set aside (Sauron), which shows its own face.
  const id = instruction.wave === "villain" && module && state.cards[module]?.zone !== "setAside" ? setAsideVillain(state, ctx) : module;
  if (!id || state.cards[id]?.zone !== "setAside") return state;
  return startReveal(instruction.wave === "villain" && id !== module ? updateCard(state, id, { face: "A" }) : updateCard(state, id, { face: "B" }), state.firstPlayer, ctx, steps, id);
}

/** The enemy with the Villain trait that the Villain objective's Setup set aside (Sauron), if any. */
function setAsideVillain(state: ScenarioState, ctx: ReduceContext): string | undefined {
  return Object.values(state.cards).find((card) => card.zone === "setAside" && printedOf(ctx.cards, card.code).type === "enemy" && printedOf(ctx.cards, card.code).traits.includes("Villain"))?.id;
}

/** SetCurrentWave: "make the Wave 1 deck the current wave deck". */
export function setCurrentWave(state: ScenarioState, instruction: InstructionOf<"SetCurrentWave">): ScenarioState {
  return { ...state, mirror: { ...mirrorOf(state), current: instruction.wave } };
}

/** ShuffleWaveIntoEncounter: the deck of the wave and the encounter discard pile go into the encounter deck, which is shuffled. */
export function shuffleWaveIntoEncounter(state: ScenarioState, instruction: InstructionOf<"ShuffleWaveIntoEncounter">): ScenarioState {
  const zone = WAVE_ZONES[instruction.wave];
  let next = state;
  for (const id of [...pileOf(state, zone), ...state.encounterDiscard]) next = moveToEncounterDeckDown(next, id).state;
  return shuffleEncounterDeck(next);
}

/** RevealFromWaveDeck: the acting player reveals the top card of the current wave deck as if from the encounter deck. Once it resolved they are asked whether to engage it (OfferWaveEngage). An empty or missing deck reveals nothing. */
export function revealFromWaveDeck(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const current = state.mirror?.current;
  const top = current ? topOf(state, WAVE_ZONES[current]) : undefined;
  if (top == null || state.seats[focus.seat]?.eliminated) return state;
  const offer: Instruction = { verb: "OfferWaveEngage", id: top };
  const queued = queueFront(state, [{ instruction: offer, seat: focus.seat, chosen: null }]);
  return startReveal(queued, focus.seat, ctx, steps, top);
}

/** OfferWaveEngage: when the revealed card is an enemy in the staging area, the player may engage it at once, whatever its engagement cost (alep.faq-the-mirror-of-galadriel-decks). */
export function offerWaveEngage(state: ScenarioState, instruction: InstructionOf<"OfferWaveEngage">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const card = state.cards[instruction.id];
  // An engagement the player chooses, so what bars an optional engagement of this enemy for them bars it (505042:B:1).
  if (!card || card.zone !== "staging" || printedOf(ctx.cards, card.code).type !== "enemy" || mirrorEngageBarred(state, instruction.id, focus.seat)) return state;
  // "While Walls of Rammas is your active location, you must choose to optionally engage enemies you reveal through Siege of Middle-earth's Forced effect, if able" (505045:A:1).
  const active = mirrorActiveOf(state, focus.seat);
  if (active && flagged(state, active, "mustEngageWave")) return flagged(state, instruction.id, "cannotBeEngaged") ? state : queueFront(state, [{ instruction: { verb: "EngageWaveCard", id: instruction.id }, seat: focus.seat, chosen: null }]);
  const choose: Instruction = { verb: "Choose", who: "actor", options: [{ id: "engage", instructions: [{ verb: "EngageWaveCard", id: instruction.id }] }, { id: "stay", instructions: [] }] };
  return queueFront(state, [{ instruction: choose, seat: focus.seat, chosen: null }]);
}

/** EngageWaveCard: the acting player engages the enemy (an engagement they chose, so "after a player optionally engages an enemy" hears it). */
export function engageWaveCard(state: ScenarioState, instruction: InstructionOf<"EngageWaveCard">, focus: Focus, steps: EngineStep[]): ScenarioState {
  return state.cards[instruction.id]?.zone === "staging" ? engageWith(state, focus.seat, instruction.id, steps) : state;
}

/** BuildVillainDeck: the set-aside cards of the encounter set but the card with the code `except` are shuffled into the Villain deck, facedown. */
export function buildVillainDeck(state: ScenarioState, instruction: InstructionOf<"BuildVillainDeck">, ctx: ReduceContext): ScenarioState {
  const zone = WAVE_ZONES.villain;
  const ids = Object.values(state.cards).filter((card) => card.zone === "setAside" && card.code !== instruction.except && printedOf(ctx.cards, card.code).encounterSet === instruction.set).map((card) => card.id);
  const dealt = ids.reduce((next, id) => updateCard(moveCard(next, id, { zone }), id, { face: "down", controller: null }), withPile(state, zone, pileOf(state, zone)));
  return shufflePile(dealt, zone);
}
