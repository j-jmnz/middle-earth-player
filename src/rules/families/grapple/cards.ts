// Rules: dcce.stormcaller-and-the-thing, dcce.stormcaller-elite, dcce.campaign-mode, dcce.campaign-setup-the-thing-in-the-depths, rr.search (data/rules/entries.json); ledger lines 12040:B:1, 12039:B:2,
// 12041:A:1, 12055:A:1, 11194:A:3. The verbs of the grapple family that move cards: the encounter cards a Grapple effect discards, the encounter set that is removed and the one that is shuffled in at stage 2,
// the Stormcaller Elite turning to its objective ally sides, the Campaign Mode only side, and the cards the campaign card gives.
import type { Instruction } from "../../../catalog/boundary.ts";

import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import { askTarget } from "../../windows/choices.ts";
import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import { beginEnemyAttack } from "../../combat/combat.ts";
import { attackBarred } from "../../interpret/constants.ts";
import { hasTrait } from "../../interpret/conditions.ts";
import { dealOneShadow } from "../../interpret/interpret.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { lastPicked, seatOf } from "../../interpret/player-verbs.ts";
import { printedOf } from "../../core/printed.ts";
import { queueEvent } from "../../windows/queue.ts";
import type { ScenarioState, ZoneName } from "../../core/state.ts";
import { heldAmount, inPlay, updateCard } from "../../core/state.ts";
import type { Destination } from "../../core/zones.ts";
import { moveCard } from "../../core/zones.ts";
import { dealAttackShadow } from "../defense/listen.ts";
import { effectData, moveEncounter, setAsideNamed } from "../encounter/moves.ts";
import { resolveGrapple } from "./attach.ts";
import type { Focus } from "../index.ts";
import { queueFront } from "../play/refs.ts";
import { topFrame } from "../../windows/windows.ts";
import { isElite } from "../sea/routes.ts";
import { lastPlayer } from "../sea/players.ts";
import { turnOrder } from "../smaug/cards.ts";
import { inSet } from "../nightmare/hobbit.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

// The zones an encounter card of the set can be in: the decks, the play areas (the staging area, the engagement areas, the active location, the cards grappled), and the shadow cards dealt to enemies.
const SET_ZONES: ReadonlySet<ZoneName> = new Set(["encounterDeck", "encounterDiscard", "staging", "engaged", "activeLocation", "secondActiveLocation", "grappled", "seatStaging", "stormcallerArea", "shadow"]);

/** DiscardTopGrapple and DiscardUntilGrapple: the cards go from the top of the encounter deck to its discard pile, face up, and each enemy the effect discarded resolves its Grapple keyword in turn. */
export function discardAndGrapple(state: ScenarioState, instruction: Verb<"DiscardTopGrapple"> | Verb<"DiscardUntilGrapple">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const count = resolveAmount(state, instruction.count, frameScope(state, focus.seat, focus.sourceId), ctx);
  const grapplers: string[] = [];
  let next = state;
  let counted = 0;
  while (counted < count) {
    const top = next.encounterDeck[0];
    if (!top) break;
    next = updateCard(moveCard(next, top, { zone: "encounterDiscard" }), top, { face: "up", controller: null });
    const printed = printedOf(ctx.cards, next.cards[top]?.code ?? "");
    if (instruction.verb === "DiscardTopGrapple") counted += 1;
    else if (printed.type === "enemy" && hasTrait(next, top, instruction.trait, ctx)) counted += 1;
    else continue;
    if (printed.keywords.grapple != null) grapplers.push(top);
  }
  const cause = currentCause(steps, UNATTRIBUTED);
  return queueFront(next, grapplers.map((card) => ({ instruction: { verb: "ResolveGrapple" as const, card }, seat: next.firstPlayer, chosen: null, cause })));
}

/** FlipSetAside: the set-aside card with this title shows its side B; so does the one in the staging area, which the scenario dealt there before the campaign Setup ("Use Temple Guardian's 'Campaign Mode only' side"). */
export function flipSetAside(state: ScenarioState, instruction: Verb<"FlipSetAside">, ctx: ReduceContext): ScenarioState {
  const id = setAsideNamed(state, instruction.name, ctx) ?? state.staging.find((other) => printedOf(ctx.cards, state.cards[other]?.code ?? "").name === instruction.name);
  return id ? updateCard(state, id, { face: "B" }) : state;
}

/** The Stormcaller Elite card in play with this title showing its `from` side turns to the other side, faceup and without tokens, in `dest` under `controller`; the flip is a step of `seat`. */
function turnElite(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[], name: string, from: "enemy" | "objective", dest: Destination, controller: number | null, seat: number): { state: ScenarioState; id: string } | null {
  const card = Object.values(state.cards).find((other) => inPlay(other.zone) && isElite(printedOf(ctx.cards, other.code)) && printedOf(ctx.cards, other.code).type === from && printedOf(ctx.cards, other.code).name === name);
  const side = [...ctx.cards.values()].find((printed) => isElite(printed) && printed.type === (from === "enemy" ? "objective" : "enemy") && printed.name === name);
  if (!card || !side) return null;
  const flipped = updateCard(moveCard(state, card.id, dest), card.id, { code: side.code, face: "up", damage: 0, progress: 0, resources: 0, exhausted: false, controller });
  steps.push({ kind: "flip", cardId: card.id, seat });
  return { state: flipped, id: card.id };
}

/** FlipElite: the Stormcaller Elite card in play with this title (its enemy side) becomes the objective ally side, without tokens, in the play area of the first or the last player. It hears that it flipped. */
export function flipElite(state: ScenarioState, instruction: Verb<"FlipElite">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const seat = instruction.to === "lastPlayer" ? lastPlayer(state) : state.firstPlayer;
  const turned = turnElite(state, ctx, steps, instruction.name, "enemy", { zone: "play", seat }, seat, seat);
  return turned ? queueEvent(turned.state, { trigger: "flipped", seat, cardId: turned.id, subject: turned.id }) : state;
}

/** FlipEliteAndAttack: the Stormcaller Elite card in play with this title (its objective ally side) shows its enemy side in the staging area, faceup and without tokens, then attacks the first player (12093:A:1). While the table holds
 * `attacksEachPlayer` (the Drowned Ruins Nightmare, 905201:A:3) he attacks each player in turn order instead: the later attacks follow the first, one after another, as its attack ends (`seat`, engine use: the player of a later attack). */
export function flipEliteAndAttack(state: ScenarioState, instruction: Verb<"FlipEliteAndAttack">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const later = instruction.seat != null;
  const turned = later ? eliteEnemy(state, instruction.name, ctx) : turnElite(state, ctx, steps, instruction.name, "objective", { zone: "staging" }, null, state.firstPlayer);
  if (!turned) return state;
  const seat = instruction.seat ?? state.firstPlayer;
  const order = turnOrder(state);
  const next = order[order.indexOf(seat) + 1];
  const started = enemyAttacksSeat(turned.state, turned.id, seat, ctx, steps);
  // A later attack begins as an attack ends, in the frame that runs what the first one left: what that frame still has to do waits for this attack's end, as it waited for the first one's.
  const begun = later && started.pendingAttack !== state.pendingAttack ? holdRest(started, topFrame(state)?.id, steps) : started;
  const attack = begun.pendingAttack;
  if (next == null || heldAmount(state, "table", "attacksEachPlayer") <= 0) return begun;
  const more: Verb<"FlipEliteAndAttack"> = { verb: "FlipEliteAndAttack", name: instruction.name, seat: next };
  // No attack began for this player (an eliminated one, an attack barred): the next player's follows at once.
  if (!attack || attack === state.pendingAttack) return flipEliteAndAttack(begun, more, ctx, steps);
  return { ...begun, pendingAttack: { ...attack, after: [...(attack.after ?? []), more], afterCause: currentCause(steps, UNATTRIBUTED) } };
}

// The instructions the running effect (the frame `frameId`, which a Forced effect of the attack's own may have covered since) has left wait on the attack in progress and run when it ends: the effect goes on once the attacks are over.
function holdRest(state: ScenarioState, frameId: string | undefined, steps: EngineStep[]): ScenarioState {
  const attack = state.pendingAttack;
  const frame = state.stack.find((entry) => entry.id === frameId);
  if (!attack || frame?.data.kind !== "effect" || frame.data.queue.length === 0) return state;
  const cause = currentCause(steps, UNATTRIBUTED);
  const waiting = frame.data.queue.map((item) => ({ instruction: item.instruction, cause: item.cause ?? cause }));
  const stack = state.stack.map((entry) => (entry.id === frameId && entry.data.kind === "effect" ? { ...entry, data: { ...entry.data, queue: [] } } : entry));
  return { ...state, stack, pendingAttack: { ...attack, onEnd: [...(attack.onEnd ?? []), ...waiting] } };
}

// The card in play with this title that shows its enemy side (a later attack of FlipEliteAndAttack).
function eliteEnemy(state: ScenarioState, name: string, ctx: ReduceContext): { state: ScenarioState; id: string } | null {
  const found = Object.values(state.cards).find((card) => inPlay(card.zone) && isElite(printedOf(ctx.cards, card.code)) && printedOf(ctx.cards, card.code).type === "enemy" && printedOf(ctx.cards, card.code).name === name);
  return found ? { state, id: found.id } : null;
}

/** RemoveEncounterSet: every card of the encounter set in a deck, the discard pile or a play area (and the shadow cards it dealt) leaves the game; the cards attached to those in play are discarded. With `setAsideOnly` only the cards still set aside leave. */
export function removeEncounterSet(state: ScenarioState, instruction: Verb<"RemoveEncounterSet">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  let count = 0;
  for (const card of Object.values(state.cards)) {
    if (!(instruction.setAsideOnly === true ? card.zone === "setAside" : SET_ZONES.has(card.zone)) || printedOf(ctx.cards, card.code).encounterSet !== instruction.set) continue;
    count += 1;
    next = inPlay(card.zone) ? moveEncounter(next, card.id, "removed", state.firstPlayer, ctx, steps) : moveCard(next, card.id, { zone: "removed" });
  }
  steps.push({ kind: "removeSet", set: instruction.set, count });
  return next;
}

/** ShuffleSetAsideSet: every set-aside card of the encounter set joins the encounter deck (the deck is shuffled by the step after it). A boon or burden of the set (Sea Serpent) is a card of the campaign, not of the set the scenario sets aside. */
export function shuffleSetAsideSet(state: ScenarioState, instruction: Verb<"ShuffleSetAsideSet">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  let count = 0;
  for (const id of state.setAside) {
    const printed = printedOf(ctx.cards, state.cards[id]?.code ?? "");
    if (!inSet(printed.encounterSet, instruction.set) || printed.campaignKind != null) continue;
    count += 1;
    next = moveEncounter(next, id, "shuffle", state.firstPlayer, ctx, steps);
  }
  steps.push({ kind: "shuffleSet", set: instruction.set, count });
  return next;
}

/** AddResourcesSetAside: the set-aside cards with these codes hold the resources until they enter play; with `anyOutOfPlay` so do the cards of that code in the encounter deck, the encounter discard pile and the victory display (905002:A:2). */
export function addResourcesSetAside(state: ScenarioState, instruction: Verb<"AddResourcesSetAside">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  let next = state;
  const ids = instruction.anyOutOfPlay ? [...state.setAside, ...Object.values(state.cards).filter((card) => card.zone === "encounterDeck" || card.zone === "encounterDiscard" || card.zone === "victory").map((card) => card.id)] : state.setAside;
  for (const id of ids) {
    const card = state.cards[id];
    if (card && amount > 0 && instruction.codes.includes(card.code)) next = updateCard(next, id, { resources: card.resources + amount });
  }
  return next;
}

/** AddSetAsideToHand: the set-aside card with this code joins the hand of the player last picked, and counts as a card the campaign card gave this game. */
export function addSetAsideToHand(state: ScenarioState, instruction: Verb<"AddSetAsideToHand">, focus: Focus): ScenarioState {
  const id = state.setAside.find((other) => state.cards[other]?.code === instruction.code);
  const seat = seatOf(lastPicked(state)) ?? focus.seat;
  if (!id || state.seats[seat]?.eliminated) return state;
  const added = updateCard(moveCard(state, id, { zone: "hand", seat }), id, { owner: seat, face: "up" });
  return { ...added, chosenAtSetup: [...(added.chosenAtSetup ?? []), { code: instruction.code, seat }] };
}

/** RemoveCodeFromGame: the card in play with this code leaves the game. */
export function removeCodeFromGame(state: ScenarioState, instruction: Verb<"RemoveCodeFromGame">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const card = Object.values(state.cards).find((other) => other.code === instruction.code && inPlay(other.zone));
  return card ? moveEncounter(state, card.id, "removed", state.firstPlayer, ctx, steps) : state;
}

/** EngageOrGrapple: the actor chooses, as the shadow effect resolves, for the shadow card that is an enemy; the choice is done once the attack is over: the card comes into play engaged with them and is dealt a shadow
 * card of its own, or it resolves its Grapple keyword. */
export function engageOrGrapple(state: ScenarioState, instruction: Verb<"EngageOrGrapple">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = instruction.card ?? focus.sourceId;
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || printedOf(ctx.cards, card.code).type !== "enemy") return state;
  if (instruction.choice != null) {
    // The attack is over: the shadow card is still dealt, or already in the encounter discard pile.
    if (instruction.choice === "grapple") return resolveGrapple(state, { verb: "ResolveGrapple", card: id }, focus, ctx, steps);
    return dealOneShadow(moveEncounter(state, id, "engaged", focus.seat, ctx, steps), id, steps, ctx);
  }
  if (focus.chosen == null) return effectData(state) ? askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, ["engage", "grapple"]) : state;
  const attack = state.pendingAttack;
  if (!attack || (focus.chosen !== "engage" && focus.chosen !== "grapple")) return state;
  return { ...state, pendingAttack: { ...attack, after: [...(attack.after ?? []), { verb: "EngageOrGrapple", card: id, choice: focus.chosen }], afterCause: attack.afterCause ?? currentCause(steps, UNATTRIBUTED) } };
}

/** AttackFirstPlayer: the source enemy attacks the first player now, from the staging area or while engaged with any player, as an attack outside the combat phase. */
export function attackFirstPlayer(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  return enemyAttacksFirstPlayer(state, focus.sourceId, ctx, steps);
}

/** The enemy attacks the first player now, from the staging area or while engaged with any player (the nemesis of 18076:B:2 shares it). */
export function enemyAttacksFirstPlayer(state: ScenarioState, id: string | null, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  return enemyAttacksSeat(state, id, state.firstPlayer, ctx, steps);
}

/** The enemy attacks this player now, from the staging area or while engaged with any player, as an attack outside the combat phase. */
export function enemyAttacksSeat(state: ScenarioState, id: string | null, seat: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const enemy = id ? state.cards[id] : undefined;
  if (!id || !enemy || (enemy.zone !== "staging" && enemy.zone !== "engaged") || attackBarred(state, id, seat) || state.seats[seat]?.eliminated) return state;
  const begun = beginEnemyAttack(dealAttackShadow(state, id, ctx, steps), seat, id, ctx, steps, { fromStaging: enemy.zone === "staging" });
  return begun.pendingAttack ? { ...begun, pendingAttack: { ...begun.pendingAttack, immediate: true } } : begun;
}

/** GainChosenTrait: the actor chooses a Trait printed on a card of the game that the last picked card lacks; it has the Trait until the end of the round. */
export function gainChosenTrait(state: ScenarioState, instruction: Verb<"GainChosenTrait">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = lastPicked(state);
  if (!state.cards[id]) return state;
  const traits = [...new Set([...ctx.cards.values()].flatMap((printed) => printed.traits))].filter((trait) => !hasTrait(state, id, trait, ctx)).sort();
  const chosen = focus.chosen && traits.includes(focus.chosen) ? focus.chosen : undefined;
  if (!chosen) return traits.length > 0 && effectData(state) ? askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, traits) : state;
  return { ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId: focus.sourceId ?? id, stat: "traitGained", amount: 1, until: "endOfRound", trait: chosen }] };
}
