// Rules: alep.turncoat, alep.turncoat-characters, alep.turncoat-enemies, alep.turncoat-faq-1, alep.turncoat-faq-2, alep.faq-308010 (data/rules/entries.json); ledger lines 308010:A:1, 308010:A:2.
// An enemy that holds turncoat (an attached card with a `GrantTurncoat` record) becomes the code `<code>~turncoat` (rules/core/printed.ts): an ally of the card's controller with Willpower equal to its printed Threat, the tokens gone. The encounter deck stays its
// owner (fromEncounterDeck), so it is discarded to the encounter discard pile. When no attached card grants turncoat any more, the ally is an enemy engaged with the player who controlled it, its tokens gone and its attachments under no player; out of play it is the enemy again. A card has one instance of turncoat
// only (alep.turncoat-faq-2): a second granting card changes nothing. "Limit 1 copy in play per Istari character in play": the copies beyond the number of such characters are discarded, the first player choosing (alep.faq-308010).
import type { EngineStep } from "../../core/intents.ts";
import { ruleCause } from "../../core/cause.ts";
import { gameReads } from "../../core/game-reads.ts";
import { fallenBase, printedOf } from "../../core/printed.ts";
import { isTurncoatCode, turncoatCode } from "../../core/turncoat-card.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay, updateCard } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { constantInstructions } from "../../interpret/constant-records.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { hasTrait } from "../../interpret/conditions.ts";
import { engageWith } from "../../quest/quest.ts";

/** The controller of the card that grants turncoat to each card now (the first granting card in play wins when several do). */
function grants(state: ScenarioState, ctx: ReduceContext): Map<string, number> {
  const found = new Map<string, number>();
  for (const { source, instruction } of constantInstructions(state, ctx)) {
    if (instruction.verb !== "GrantTurncoat" || !source.host || found.has(source.host)) continue;
    found.set(source.host, source.controller ?? state.firstPlayer);
  }
  return found;
}

/** The enemy at the card becomes an ally of the seat: it goes into the seat's play area, its tokens are gone, and the attached cards are the seat's to control. */
function turn(state: ScenarioState, id: string, seat: number): ScenarioState {
  const card = state.cards[id];
  if (!card) return state;
  const moved = updateCard(moveCard(state, id, { zone: "play", seat }), id, { code: turncoatCode(card.code), face: "up", damage: 0, progress: 0, resources: 0, exhausted: false, committed: false });
  return (state.cards[id]?.attachments ?? []).reduce((next, attached) => {
    const held = next.cards[attached];
    if (!held) return next;
    // Control moves to the seat; a player card keeps its owner, whose discard pile it leaves to.
    const owner = held.owner ?? held.controller;
    return updateCard(next, attached, { controller: seat, owner: owner != null && owner !== seat ? owner : undefined });
  }, moved);
}

/** The ally is an enemy again: its tokens are gone, the encounter deck takes control of it and its attachments, and it engages the seat that controlled it (alep.turncoat-enemies). */
function turnBack(state: ScenarioState, id: string, steps: EngineStep[]): ScenarioState {
  const card = state.cards[id];
  if (!card) return state;
  const seat = card.controller ?? state.firstPlayer;
  const enemy = updateCard(state, id, { code: fallenBase(card.code), damage: 0, progress: 0, resources: 0, exhausted: false, committed: false });
  const restored = (card.attachments ?? []).reduce((next, attached) => {
    const held = next.cards[attached];
    if (!held || held.controller === null) return next;
    return updateCard(next, attached, { controller: null, owner: held.owner ?? held.controller });
  }, enemy);
  return engageWith(restored, seat, id, steps);
}

/** The settle sweep: enemies that hold turncoat are allies, allies that lost it are enemies, and the copies over the limit are discarded. */
export function turncoatSweep(from: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (!gameReads(from, ctx, '"GrantTurncoat"')) return from;
  if (from.stack.length > 0 || from.lost || from.failure || from.stageCleared) return from;
  let state = from;
  const granted = grants(state, ctx);
  for (const card of Object.values(state.cards)) {
    if (!isTurncoatCode(card.code)) continue;
    if (!inPlay(card.zone)) state = updateCard(state, card.id, { code: fallenBase(card.code) });
    else if (!granted.has(card.id)) state = turnBack(state, card.id, steps);
  }
  for (const [id, seat] of granted) {
    const card = state.cards[id];
    if (!card || (card.zone !== "engaged" && card.zone !== "staging") || isTurncoatCode(card.code) || printedOf(ctx.cards, card.code).type !== "enemy" || state.seats[seat]?.eliminated) continue;
    state = turn(state, id, seat);
  }
  return state === from ? limitSweep(state, ctx, steps) : state;
}

/** Copies of a limited card beyond the characters with its trait: the first player picks which to discard, one a pass. */
function limitSweep(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  for (const { source, instruction } of constantInstructions(state, ctx)) {
    if (instruction.verb !== "LimitPerTrait") continue;
    const name = printedOf(ctx.cards, source.code).name;
    const copies = Object.values(state.cards).filter((card) => card.zone === "attached" && printedOf(ctx.cards, card.code).name === name).length;
    const room = Object.values(state.cards).filter((card) => inPlay(card.zone) && card.zone !== "attached" && printedOf(ctx.cards, card.code).type !== "enemy" && hasTrait(state, card.id, instruction.trait, ctx)).length;
    if (copies <= room) continue;
    return pushEffectFrame(state, { frame: "ResolveEffect", sourceId: source.id, actor: state.firstPlayer, peril: false, effectId: `${source.code}:limit`, instructions: [{ verb: "Pick", pick: { type: "attachment", control: "any", names: [name], who: "firstPlayer" } }, { verb: "Discard", target: { kind: "picked" } }], picked: [], cancel: null, blockCancel: null, cause: ruleCause("alep.faq-308010") }, steps);
  }
  return state;
}
