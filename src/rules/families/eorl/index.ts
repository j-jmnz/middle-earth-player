// Rules: alep.looter-x, alep.loot-piles, alep.vast, alep.devoted (data/rules/entries.json).
// The verbs src/catalog/families/eorl.ts adds, for the keywords of Children of Eorl that only fan-made cards print. Devoted is read where a card is paid for (devoted.ts, player/cost-rules.ts), Looter X where an engagement is announced
// (looter.ts, windows/events.ts), Vast in the Travel cost of a location (vast.ts, grapple/travel.ts) and in the settle hook after the quest resolves. Each hook stops at its first check (the printed keyword) in a game that deals no such card.
import type { Instruction } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { RulesFamily } from "../../interpret/family-manifest.ts";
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
    default:
      return null;
  }
}

export const manifest: RulesFamily = {
  name: "eorl",
  verbs: ["ResolveLooter", "ExhaustMountOrHero", "PlaceVastProgress", "AddToLootPile", "MoveLoot", "PlayFromLoot", "DamageOrExhaustEach", "CheckSubjectEngagement", "DamageBeacon", "BeaconQuest", "EngageRandomPlayer", "MarkNextEngaged", "DiscardHeldCopies", "EngageDiscardedAndAttack", "TakeAllyFromCollection", "GrantNextSecrecy", "TravelAsSecond"],
  run,
  settle: { before: (state, ctx, steps) => clueSweep(mountSweep(orphanPiles(vastResponse(flipFullReclaim(state, steps), ctx, steps), ctx, steps), ctx, steps), ctx, steps) },
  travel: { unpayable: (state, instruction, ctx, locationId) => vastUnpayable(state, instruction, ctx) || lootTravelUnpayable(state, instruction, ctx, locationId), forced: nonVastTravel, second: takesSecondSlot },
  combat: { attack: (state, _enemyId, _attacker, _target, attackerId) => attackLimitReason(state, attackerId), defense: defenseLimitReason },
  pool: lootPool,
  pick: (state, id, spec, _at, ctx) => eorlPick(state, id, spec, ctx),
  amount: lootAmount,
};
