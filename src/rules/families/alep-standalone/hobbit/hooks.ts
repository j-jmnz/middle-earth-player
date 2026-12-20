// Rules: alep.the-hobbit-boons-area, alep.the-hobbit-letter-b (data/rules/entries.json); ledger lines 503007:A:1, 503025:A:1. The hooks of The Hobbit the family manifest (../index.ts) calls: who triggers the boons. Each stops at a card of the boons area, so a game of another scenario never reads past it.
import type { Amount, Condition, PickSpec } from "../../../../catalog/boundary.ts";
import { pileDealt, pileOf } from "../../../core/piles.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flagged, inPlay } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Scope } from "../../../interpret/conditions.ts";
import { lastPickedSeat } from "../../play/refs.ts";
import { needsBarrels } from "./barrels.ts";
import { boonCount, boonsIn } from "./boons.ts";
import { firstMerry, typeMatched } from "./smaug.ts";
import { topWillpowerHeroes } from "./longing.ts";
import { poisonOn } from "./poison.ts";
import { riddledCards } from "./riddles.ts";

const BILBO = "503007";

/** Why a seat may not use an Action or a Response of a boon (503007:A:1): only the first player, who controls Bilbo Baggins, triggers the cards of the boons area, and only once he is in play. Null for any other card. */
export function boonTriggerBar(state: ScenarioState, sourceId: string, seat: number): string | null {
  if (state.cards[sourceId]?.zone !== "boonsArea") return null;
  if (seat !== state.firstPlayer) return "Only the first player triggers the boons";
  const bilbo = Object.values(state.cards).find((card) => card.code === BILBO && inPlay(card.zone));
  return bilbo == null ? "Bilbo Baggins is not in play" : null;
}

/** The characters in play: the heroes and the allies, whoever controls them. */
export function charactersInPlay(state: ScenarioState, ctx: ReduceContext): string[] {
  return Object.values(state.cards)
    .filter((card) => inPlay(card.zone) && card.asAttachment == null && ["hero", "ally"].includes(printedOf(ctx.cards, card.code).type))
    .map((card) => card.id);
}

/** The condition kind `hobbit`, or null for any other condition. */
export function hobbitCondition(state: ScenarioState, condition: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  if (condition.kind !== "hobbit") return null;
  switch (condition.is) {
    case "riddleDeck":
      return pileDealt(state, "riddleDeck");
    case "riddleCards":
      return pileOf(state, "riddleDeck").length > 0;
    case "boonsAtLeast":
      return boonCount(state) >= (condition.min ?? 0);
    case "lowProgress":
      return (state.questStage == null ? 0 : (state.cards[state.questStage]?.progress ?? 0)) < 2 * charactersInPlay(state, ctx).length;
    case "progressAtLeast":
      return (state.questStage == null ? 0 : (state.cards[state.questStage]?.progress ?? 0)) >= (condition.min ?? 0);
    case "boonsBelow":
      return boonCount(state) < (condition.min ?? 0);
    case "allUnique":
      return charactersInPlay(state, ctx).every((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").isUnique);
    case "allUnrestricted":
      return !Object.values(state.cards).some((card) => card.zone === "attached" && printedOf(ctx.cards, card.code).type === "attachment" && printedOf(ctx.cards, card.code).keywords.restricted);
    case "firstMerry":
      return firstMerry(state);
    case "typeMatched":
      return typeMatched(state);
    case "mustBoth":
      return boonCount(state) >= 4 && lastPickedSeat(state) === scope.actor;
    case "mayChoose":
      return !(boonCount(state) >= 4 && lastPickedSeat(state) === scope.actor);
    default:
      return null;
  }
}

/** The amount `hobbitBoons`, B, or null for any other amount. */
export function hobbitAmount(state: ScenarioState, amount: Exclude<Amount, number>): number | null {
  return amount.hobbitBoons ? boonCount(state) : null;
}

/** The pool of a pick that names the boons area (`hobbit: "inBoons"`): the boons are no player's card, so no zone of a seat holds them. Null for any other pick. */
export function hobbitPool(state: ScenarioState, spec: PickSpec): string[] | null {
  return spec.hobbit === "inBoons" ? boonsIn(state) : null;
}

/** The pick filter `hobbit`: false takes the card out of the pick, true leaves the other filters to decide. */
export function hobbitPick(state: ScenarioState, id: string, spec: PickSpec, ctx: ReduceContext, seat?: number): boolean {
  if (spec.hobbit === "topWillpower") return seat != null && topWillpowerHeroes(state, seat, ctx).includes(id);
  if (spec.hobbit === "inBoons") return boonsIn(state).includes(id);
  if (spec.hobbit === "needsBarrels") return needsBarrels(state, id, ctx);
  if (spec.hobbit === "riddled") return riddledCards(state).includes(id);
  if (spec.hobbit === "poisoned") return poisonOn(state, id) > 0;
  if (spec.hobbit === "mostPoisoned") return poisonOn(state, id) === Math.max(0, ...Object.keys(state.hobbit?.poison ?? {}).filter((other) => state.cards[other]?.exhausted !== true).map((other) => poisonOn(state, other))) && state.cards[id]?.exhausted !== true;
  return true;
}

const OLD_FAT_SPIDER = "503050";

/** The combat.defense hook (503050:A:2): only a character with at least 1 poison token defends against Old Fat Spider. Null for any other attack. */
export function spiderDefenseReason(state: ScenarioState, defenderId: string): string | null {
  const attacker = state.pendingAttack ? state.cards[state.pendingAttack.enemyId] : undefined;
  return attacker?.code === OLD_FAT_SPIDER && poisonOn(state, defenderId) === 0 ? "Only a character with a poison token defends against Old Fat Spider" : null;
}

const ARMY_ENEMIES: readonly string[] = ["503064", "503065"];

/** NoteBolgSeats (503068:A:3): at the beginning of the combat phase, the players with no Army enemy engaged are the ones Bolg is considered engaged with until the end of the phase. The set is fixed here. */
export function noteBolgSeats(state: ScenarioState): ScenarioState {
  const seats = state.seats.flatMap((seat, index) => (seat.eliminated === true || (seat.engaged ?? []).some((enemy) => ARMY_ENEMIES.includes(state.cards[enemy]?.code ?? "")) ? [] : [index]));
  return state.hobbit == null ? state : { ...state, hobbit: { ...state.hobbit, bolg: { round: state.round, seats } } };
}

/** The flag `engagedWithUnarmied` of Bolg (503068:A:3): in the combat phase it is considered engaged with each player noted at the beginning of the phase. */
export function bolgEngages(state: ScenarioState, id: string, seat: number): boolean {
  const noted = state.hobbit?.bolg;
  return state.phase === "Combat" && flagged(state, id, "engagedWithUnarmied") && noted?.round === state.round && noted.seats.includes(seat) && state.seats[seat]?.eliminated !== true;
}
