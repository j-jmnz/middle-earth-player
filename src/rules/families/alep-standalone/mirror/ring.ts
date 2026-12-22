// Rules: alep.faq-the-mirror-of-galadriel-the-one-ring (data/rules/entries.json); ledger lines 505044:A:2, 505009:A:2.
// The Ring-lord of The Mirror of Galadriel: the hero The One Ring is attached to (it holds the flag `ringLord`, set by the Ring's own record), and its controller is the Ring-lord player.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { effectCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { VILLAIN_SUFFIX } from "../../../../catalog/effect-index.ts";
import { mirrorOf } from "./types.ts";
import { TURNED_SUFFIX } from "../../../core/derived-card.ts";
import { eliminateEmpties } from "../../../core/eliminate.ts";
import { isCharacterType, isTurnedCode, printedOf } from "../../../core/printed.ts";
import { dropAttributeTokens } from "../../fellsummer/tokens.ts";
import { hasEncounterKeyword } from "../../sidequests/encounter.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flagged, inPlay, updateCard } from "../../../core/state.ts";
import { attachTo, moveCard } from "../../../core/zones.ts";
import { characters } from "../../../combat/combat.ts";
import type { QueueItem } from "../../../windows/frame-types.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { engageWith } from "../../../quest/quest.ts";
import type { Focus } from "../../index.ts";
import { lastPickedCard, queueFront } from "../../play/refs.ts";

/** The seat of the Ring-lord player, or null: the Ring is on no hero (it lies with Sauron, or is not in play). */
export function ringLordSeat(state: ScenarioState): number | null {
  for (const id of Object.keys(state.cards)) {
    const card = state.cards[id];
    if (card && card.controller != null && flagged(state, id, "ringLord")) return card.controller;
  }
  return null;
}

const RING = "505044";
const SAURON = "505057";
const DARK_LORD = "505043";

/** TurnCharacter: the character (the Ring-lord hero, or the last picked one) becomes an enemy engaged with its former controller; nothing happens to a card that is not a character in a player's control or already has turncoat (alep.turncoat-faq-2). */
export function turnCharacter(state: ScenarioState, instruction: InstructionOf<"TurnCharacter">, _focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = instruction.target === "ringLord" ? Object.keys(state.cards).find((candidate) => flagged(state, candidate, "ringLord")) : lastPickedCard(state);
  return id ? turnCard(state, id, ctx, steps) : state;
}

/** An objective-ally that leaves play with turncoat is removed from the game (alep.turncoat-characters), and so is an ally with the Encounter keyword (alep.faq-turncoat-encounter-keyword). */
export function turnsOutOfTheGame(code: string, ctx: ReduceContext): boolean {
  return printedOf(ctx.cards, code).type === "objective" || hasEncounterKeyword(ctx, code);
}

/** The character `id` gains turncoat (TurnCharacter, and the allies the Villain Gandalf makes the players play). */
export function turnCard(state: ScenarioState, id: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const code = state.cards[id]?.code;
  return code == null || isTurnedCode(code) ? state : turnNow(state, id, turnsOutOfTheGame(code, ctx), ctx.cards, steps);
}

/** `turnCard` for a caller with no records at hand, which says itself whether the card leaves the game when it leaves play. */
export function turnNow(state: ScenarioState, id: string, removed: boolean, cards: ReduceContext["cards"], steps: EngineStep[]): ScenarioState {
  const card = state.cards[id];
  if (!card || card.controller == null || isTurnedCode(card.code) || !isCharacterType(printedOf(cards, card.code)) || state.seats[card.controller]?.eliminated) return state;
  const seat = card.controller;
  // It stays ready or exhausted as it was (rr.ownership-and-control).
  // The attached cards pass to the encounter deck with it, each still its owner's; the tokens are discarded, attribute tokens too (alep.attribute-tokens).
  const cleared = updateCard(dropAttributeTokens(state, id), id, { code: card.code + TURNED_SUFFIX, owner: card.owner ?? seat, damage: 0, progress: 0, resources: 0, committed: false, ...(removed ? { temporary: true as const } : {}) });
  const released = card.attachments.reduce((next, attached) => (next.cards[attached] ? updateCard(next, attached, { controller: null, owner: next.cards[attached]?.owner ?? next.cards[attached]?.controller ?? undefined }) : next), cleared);
  const engaged = engageWith(released, seat, id, steps);
  // A player left with no hero is eliminated (rr.player-elimination).
  return eliminateEmpties(engaged, steps);
}

/** AttachRingToSauron: The One Ring goes onto Sauron, Corrupted side up. */
export function attachRingToSauron(state: ScenarioState): ScenarioState {
  const ring = Object.values(state.cards).find((card) => card.code === RING && card.zone === "attached");
  const sauron = Object.values(state.cards).find((card) => card.code === SAURON && inPlay(card.zone));
  if (!ring || !sauron) return state;
  // The Ring leaves the card it was on (the Ring-lord, turned a step before): that card no longer lists it.
  const was = ring.host != null && ring.host !== sauron.id ? state.cards[ring.host] : undefined;
  const freed = was ? updateCard(state, was.id, { attachments: was.attachments.filter((other) => other !== ring.id) }) : state;
  return updateCard(attachTo(freed, ring.id, sauron.id), ring.id, { face: "B", controller: null });
}

/** TriggerGiveMeTheRing: the Villain objective's `giveMeTheRing` effect resolves in a frame of its own. */
export function triggerGiveMeTheRing(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  return triggerOf(state, focus, ctx, steps, DARK_LORD, "giveMeTheRing");
}

/** TriggerRingAttached: The One Ring's own `ringAttached` effect resolves in a frame of its own (505044:A:3): every Setup that attaches the Ring to a hero says so after the attach. */
export function triggerRingAttached(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  return triggerOf(state, focus, ctx, steps, RING, "ringAttached");
}

export function triggerOf(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[], code: string, trigger: string): ScenarioState {
  const card = Object.values(state.cards).find((candidate) => candidate.code === code && candidate.zone !== "setAside" && candidate.zone !== "removed");
  const effect = card ? ctx.effects.find((candidate) => candidate.cardCode === code && candidate.trigger === trigger) : undefined;
  if (!card || !effect) return state;
  return pushEffectFrame(state, { frame: "forced", sourceId: card.id, actor: focus.seat, peril: false, effectId: effect.id, instructions: effect.instructions, causes: effect.instructions.map(() => effectCause(effect)), cancel: null, blockCancel: null }, steps);
}

const GANDALF = "506087";
const TAKE_IT_GANDALF = "506072";

/** TriggerGandalfFlip: the Villain objective Take It Gandalf! resolves its own `gandalfFlip` effect in a frame of its own, in place of the reveal of the set-aside Villain (506072:B:1). */
export function triggerGandalfFlip(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  return triggerOf(state, focus, ctx, steps, TAKE_IT_GANDALF, "gandalfFlip");
}

/** FlipGandalf: The One Ring turns to its Corrupted side (it stays on Gandalf), Gandalf loses all his tokens, shows his Villain side (the card `506087~villain`) and lies in the staging area (506072:B:1). */
export function flipGandalf(state: ScenarioState): ScenarioState {
  const gandalf = Object.values(state.cards).find((card) => card.code === GANDALF && inPlay(card.zone));
  if (!gandalf) return state;
  const ring = Object.values(state.cards).find((card) => card.code === RING && inPlay(card.zone));
  const flipped = ring ? updateCard(state, ring.id, { face: "B", controller: null }) : state;
  const cleared = updateCard(flipped, gandalf.id, { damage: 0, progress: 0, resources: 0 });
  const villain = updateCard(moveCard(cleared, gandalf.id, { zone: "staging" }), gandalf.id, { code: GANDALF + VILLAIN_SUFFIX, face: "B", controller: null, exhausted: false });
  return { ...villain, mirror: { ...mirrorOf(villain), topFaceup: true } };
}

/** TurnEveryFifth: the acting player chooses 1 character for every 5 characters they control (rounded up), and each gains turncoat (506072:B:1). */
export function turnEveryFifth(state: ScenarioState, focus: Focus, ctx: ReduceContext): ScenarioState {
  const count = characters(state, focus.seat, ctx.cards).length;
  const items = Array.from({ length: Math.ceil(count / 5) }, (): QueueItem[] => [
    { instruction: { verb: "Pick", pick: { type: "character", control: "you", different: true } }, seat: focus.seat, chosen: null },
    { instruction: { verb: "TurnCharacter", target: "picked" }, seat: focus.seat, chosen: null },
  ]).flat();
  return items.length > 0 ? queueFront(state, items) : state;
}
