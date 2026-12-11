// Rules: alep.looter-x, alep.loot-piles, alep.vast, alep.devoted (data/rules/entries.json).
// The verbs src/catalog/families/eorl.ts adds, for the keywords of Children of Eorl that only fan-made cards print. Devoted is read where a card is paid for (devoted.ts, player/cost-rules.ts), Looter X where an engagement is announced
// (looter.ts, windows/events.ts), Vast in the Travel cost of a location (vast.ts, grapple/travel.ts) and in the settle hook after the quest resolves. Each hook stops at its first check (the printed keyword) in a game that deals no such card.
import type { Instruction } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { CombatHooks, RulesFamily } from "../../interpret/family-manifest.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Focus } from "../index.ts";
import { resolveLooter } from "./looter.ts";
import { addToLootPile, moveLoot, playFromLoot } from "./loot.ts";
import { lootAmount } from "./loot-amount.ts";
import { orphanPiles } from "./loot-leave.ts";
import { lootPool } from "./loot-pick.ts";
import { lootTravelUnpayable } from "./loot-travel.ts";
import { checkSubjectEngagement } from "./arrival.ts";
import { damageOrExhaustEach } from "./winds.ts";
import { exhaustMountOrHero, placeVastProgress, vastResponse, vastUnpayable } from "./vast.ts";
import { damageBeacon, flipBeaconQuest, flipFullReclaim, placeBeaconProgress } from "./beacon.ts";
import { discardHeldCopies, engageRandomPlayer, markNextEngaged } from "./engage.ts";
import { attackLimitReason, defenseLimitReason } from "./limits.ts";
import { mountSweep } from "./mount-claim.ts";
import { eorlPick } from "./pick.ts";
import { nonVastTravel } from "./vast-reads.ts";
import { clueSweep } from "./clue-sweep.ts";
import { engageDiscardedAndAttack } from "./discard-attack.ts";
import { takeAllyFromCollection } from "./ally-search.ts";
import { grantNextSecrecy } from "./next-secrecy.ts";
import { takesSecondSlot, travelAsSecond } from "./travel-second.ts";
import { steedsSweep } from "./steeds-sweep.ts";
import { steedsVerdict } from "./steeds-verdict.ts";
import { captureSteedsVerb, moveSteedsVerb } from "./steeds-verbs.ts";
import { grantNoResourceMatch, grantTraitUntil, shuffleDiscardIntoTop } from "./fote.ts";
import { steedsAmount, steedsTravelUnpayable } from "./steeds-reads.ts";
import { exhaustCharacters, frostbiteAmount } from "./gap/frostbite.ts";
import { addTimeCounters } from "./gap/time-gal.ts";
import { placeSnowbankProgress } from "./gap/snowbank.ts";
import { attachFoundToQuest } from "./gap/attach-found.ts";
import { ridgeTravelUnpayable } from "./gap/ridge.ts";
import { streamTravelUnpayable } from "./caves/costs.ts";
import { drawAndPick, pickOther, returnIfNoDamage } from "./bree/verbs.ts";
import { afterDamageEffect } from "./bree/after-damage.ts";
import { undefendedDamaged } from "./bree/undefended.ts";
import { cavesAmount } from "./caves/amount.ts";
import { sentinelBarReason } from "./caves/helm.ts";
import { caveCondition } from "./caves/condition.ts";
import { CAVES_VERBS, runCaves } from "./caves/index.ts";
import { havenCondition } from "./havens/condition.ts";
import { HAVENS_VERBS, runHavens } from "./havens/index.ts";
import { MASSING_VERBS, massingSettle, runMassing } from "./massing/index.ts";
import { havenPlayBarred, havenPlayRefusal } from "./havens/plays.ts";
import { musterAmount } from "./muster/amount.ts";
import { flipUnengaged } from "./muster/flip.ts";
import { MUSTER_VERBS, runMuster } from "./muster/index.ts";
import { CHIEFTAIN_VERBS, runChieftain } from "./chieftain/index.ts";
import { isenAmount } from "./isen/amount.ts";
import { isenCondition } from "./isen/condition.ts";
import { engageFirstSweep } from "./isen/grimrede.ts";
import { ISEN_VERBS, runIsen } from "./isen/index.ts";

// The damage of the attack in progress: the characters it hurt are announced, then the effect an `AfterAttack` with `onDamage` left runs before anyone answers the damage.
const damagedHooks: NonNullable<CombatHooks["damaged"]> = (before, after, ctx, steps) => afterDamageEffect(before, undefendedDamaged(before, after, ctx, steps), ctx, steps);

export function run(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "ResolveLooter":
      return resolveLooter(state, focus, ctx);
    case "ExhaustMountOrHero":
      return exhaustMountOrHero(state, focus, ctx, steps);
    case "PlaceVastProgress":
      return placeVastProgress(state, instruction.amount, focus, ctx, steps);
    case "AddToLootPile":
      return addToLootPile(state, instruction, focus, ctx, steps);
    case "MoveLoot":
      return moveLoot(state, instruction, focus);
    case "PlayFromLoot":
      return playFromLoot(state, focus, steps);
    case "DamageOrExhaustEach":
      return damageOrExhaustEach(state, instruction, focus, ctx, steps);
    case "CheckSubjectEngagement":
      return checkSubjectEngagement(state, focus, ctx, steps);
    case "DamageBeacon":
      return damageBeacon(state, instruction, focus, ctx, steps);
    case "BeaconQuest":
      return instruction.action === "flip" ? flipBeaconQuest(state, steps) : placeBeaconProgress(state, instruction, focus, ctx, steps);
    case "EngageRandomPlayer":
      return engageRandomPlayer(state, focus, steps);
    case "MarkNextEngaged":
      return markNextEngaged(state, focus);
    case "DiscardHeldCopies":
      return discardHeldCopies(state, focus, ctx, steps);
    case "EngageDiscardedAndAttack":
      return engageDiscardedAndAttack(state, instruction, focus, ctx, steps);
    case "TakeAllyFromCollection":
      return takeAllyFromCollection(state, instruction, focus, ctx);
    case "GrantNextSecrecy":
      return grantNextSecrecy(state, instruction, focus);
    case "TravelAsSecond":
      return travelAsSecond(state, focus, ctx, steps);
    case "MoveSteeds":
      return moveSteedsVerb(state, instruction, focus, ctx, steps);
    case "CaptureSteeds":
      return captureSteedsVerb(state, instruction, focus, ctx, steps);
    case "GrantNoResourceMatch":
      return grantNoResourceMatch(state, instruction, focus);
    case "GrantTraitUntil":
      return grantTraitUntil(state, instruction, focus);
    case "ShuffleDiscardIntoTop":
      return shuffleDiscardIntoTop(state, instruction);
    case "ExhaustCharacters":
      return exhaustCharacters(state, instruction, focus, ctx, steps);
    case "AddTimeCounters":
      return addTimeCounters(state, instruction, focus, ctx);
    case "AttachFoundToQuest":
      return attachFoundToQuest(state, instruction, focus, ctx);
    case "PlaceSnowbankProgress":
      return placeSnowbankProgress(state, instruction, focus, ctx, steps);
    case "DrawAndPick":
      return drawAndPick(state, focus, ctx, steps);
    case "ReturnIfNoDamage":
      return returnIfNoDamage(state, instruction, focus, ctx, steps);
    case "PickOther":
      return pickOther(state, focus);
    default:
      return runCaves(state, instruction, focus, ctx, steps) ?? runHavens(state, instruction, focus) ?? runMassing(state, instruction, focus, ctx, steps) ?? runMuster(state, instruction, focus, ctx) ?? runChieftain(state, instruction, focus, ctx, steps) ?? runIsen(state, instruction, focus, ctx, steps);
  }
}

/** The settle hook: the sweeps and notes of the family's cards, each stopping at its own first check in a game that deals none of them. */
function settleBefore(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const swept = clueSweep(mountSweep(orphanPiles(vastResponse(flipFullReclaim(state, steps), ctx, steps), ctx, steps), ctx, steps), ctx, steps);
  return flipUnengaged(engageFirstSweep(massingSettle(steedsVerdict(steedsSweep(swept, ctx), ctx), ctx, steps), ctx, steps), ctx);
}

export const manifest: RulesFamily = {
  name: "eorl",
  verbs: ["ResolveLooter", "ExhaustMountOrHero", "PlaceVastProgress", "AddToLootPile", "MoveLoot", "PlayFromLoot", "DamageOrExhaustEach", "CheckSubjectEngagement", "DamageBeacon", "BeaconQuest", "EngageRandomPlayer", "MarkNextEngaged", "DiscardHeldCopies", "EngageDiscardedAndAttack", "TakeAllyFromCollection", "GrantNextSecrecy", "TravelAsSecond", "MoveSteeds", "CaptureSteeds", "GrantNoResourceMatch", "GrantTraitUntil", "ShuffleDiscardIntoTop", "ExhaustCharacters", "AddTimeCounters", "AttachFoundToQuest", "PlaceSnowbankProgress", "DrawAndPick", "ReturnIfNoDamage", "PickOther", ...CAVES_VERBS, ...HAVENS_VERBS, ...MASSING_VERBS, ...MUSTER_VERBS, ...CHIEFTAIN_VERBS, ...ISEN_VERBS],
  run,
  settle: { before: settleBefore },
  travel: { unpayable: (state, instruction, ctx, locationId) => vastUnpayable(state, instruction, ctx) || lootTravelUnpayable(state, instruction, ctx, locationId) || steedsTravelUnpayable(state, instruction, ctx) || ridgeTravelUnpayable(state, instruction, ctx, locationId) || streamTravelUnpayable(state, instruction), forced: nonVastTravel, second: takesSecondSlot },
  combat: { attack: (state, _enemyId, _attacker, _target, attackerId) => attackLimitReason(state, attackerId), defense: (state, defender, cards, defenderId) => defenseLimitReason(state, defender, cards, defenderId) ?? sentinelBarReason(state, defenderId), damaged: damagedHooks },
  pool: lootPool,
  condition: (state, condition, scope, ctx) => caveCondition(state, condition, scope, ctx) ?? havenCondition(state, condition, scope) ?? isenCondition(state, condition, ctx),
  play: havenPlayBarred,
  playReason: havenPlayRefusal,
  pick: (state, id, spec, at, ctx) => eorlPick(state, id, spec, ctx, at),
  amount: (state, amount, scope, ctx) => lootAmount(state, amount, scope, ctx) ?? steedsAmount(state, amount, scope) ?? frostbiteAmount(state, amount, ctx) ?? cavesAmount(state, amount, scope, ctx) ?? musterAmount(state, amount, scope, ctx) ?? isenAmount(state, amount, scope, ctx),
};
