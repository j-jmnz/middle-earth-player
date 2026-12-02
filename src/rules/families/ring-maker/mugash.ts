// Rules: rr.the-word-choose, rr.first-player, rr.in-play-and-out-of-play, rr.victory, rr.engaged, rr.attachment-cards, rr.then (data/rules/entries.json); ledger lines 902906:A:1, 902909:A:1.
// The two verbs To Catch an Orc Nightmare adds for Mugash and the Orcs out of play: the first player's choice of an Orc set aside or in the victory display, and the enemy that lies attached to a hero as an attachment (Mugash) engaging the hero's controller and attacking him.
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { distinctChoices } from "../../core/state.ts";
import { hasTrait } from "../../interpret/conditions.ts";
import { markShort } from "../../interpret/effect-verbs.ts";
import { immediateAttack } from "../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { engageWith } from "../../quest/quest.ts";
import { askTarget } from "../../windows/choices.ts";
import { returnAttachedEnemy } from "../angmar/reanimate/attached.ts";
import { effectData, pushPicked } from "../encounter/moves.ts";
import type { Focus } from "../index.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/**
 * PickOutOfPlayEnemy ("choose an out of play Orc enemy, either set aside or in the victory display", 902906:A:1): the acting seat chooses among the enemies with the Trait that are set aside or in the victory display (copies with one title are one choice); one is taken without a question. The card becomes
 * the effect's last picked card, for AddPickedToStaging. With none the effect is short, so what follows "Then" is not attempted (rr.then, the `thenResolves` condition).
 */
export function pickOutOfPlayEnemy(state: ScenarioState, instruction: Verb<"PickOutOfPlayEnemy">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const pool = [...state.setAside, ...state.victory].filter((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "enemy" && hasTrait(state, id, instruction.trait, ctx));
  if (pool.length === 0) return pushPicked(markShort(state, ctx), null);
  const options = distinctChoices(state, pool);
  const chosen = focus.chosen != null && pool.includes(focus.chosen) ? focus.chosen : options.length === 1 || !effectData(state) ? options[0] : undefined;
  if (chosen == null) return askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  return pushPicked(state, chosen);
}

/**
 * EngageAttachedEnemy ("the player who controls that hero unattaches Mugash and engages it. Then, Mugash makes an immediate attack", 902909:A:1): the enemy with this title that lies attached to a hero as an attachment (`asAttachment`) leaves it and engages the player who controls the hero, as an
 * engagement of any kind (a Forced effect that hears an engagement hears it); with `attack` it then makes an immediate attack against that player, dealt a shadow card (faq.enemy-attacks-outside-combat). Nothing happens when no such enemy lies on a hero: no attack either.
 */
export function engageAttachedEnemy(state: ScenarioState, instruction: Verb<"EngageAttachedEnemy">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const enemy = Object.values(state.cards).find((card) => card.asAttachment === true && card.zone === "attached" && card.host != null && printedOf(ctx.cards, card.code).name === instruction.name && printedOf(ctx.cards, state.cards[card.host]?.code ?? "").type === "hero");
  const seat = enemy?.host != null ? state.cards[enemy.host]?.controller : null;
  if (!enemy || seat == null || state.seats[seat]?.eliminated) return state;
  const freed = returnAttachedEnemy(state, enemy.id);
  if (!freed) return state;
  const engaged = engageWith(freed, seat, enemy.id, steps);
  return instruction.attack === true ? immediateAttack(engaged, enemy.id, seat, ctx, steps) : engaged;
}
