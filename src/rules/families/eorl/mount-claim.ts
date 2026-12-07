// Rules: alep.faq-300071, rr.guarded, rr.restricted, rr.first-player (data/rules/entries.json); ledger lines 300071:A:1, 300079:A:1.
// "If a Mount objective is not attached, a player must claim it and attach it to a hero they control" (Stolen Steeds, 300071:A:1; docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md, Mount objectives). While the table holds `claimsMounts`, the settle sweep gives each Mount that
// lies in the staging area with no guard, one at a time, to the first player's choice of hero (a hero with room for one more Restricted attachment, so the Restricted rule never discards a Mount; with every hero full it waits), except that a Pommel-pouncer in the staging area
// with no Mount attached takes it first (the flag `takesUnclaimedMount`, held by 300079's constant): the Mount becomes its guarded objective and no player gains control. Several Mounts that were detached at once are claimed one by one, and a Pommel-pouncer takes only one.
import type { Instruction, PickSpec } from "../../../catalog/boundary.ts";
import { ruleCause } from "../../core/cause.ts";
import { gameReads } from "../../core/game-reads.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { printedOf } from "../../core/printed.ts";
import { flagged } from "../../core/state.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { guardWith } from "../objectives/guard.ts";
import { mountIsLoose, mountObjectives, noteMountHolders } from "./mount-held.ts";

/** The heroes the first player may claim a Mount onto, and the enemies that take it first (those picked by name are the ones with the flag). */
const HERO_WITH_ROOM: PickSpec = { type: "hero", control: "you", restrictedRoom: true };
const TAKER: PickSpec = { type: "enemy", control: "any", stagingOnly: true, isGuard: false };

/** The first player claims the Mount for a hero with room for one more Restricted attachment. */
const HERO_CLAIM: Instruction[] = [{ verb: "Pick", pick: HERO_WITH_ROOM }, { verb: "ClaimObjective" }];

/** The first player chooses which of the Pommel-pouncers (by printed name) takes the Mount, and it becomes that enemy's guarded objective. */
const takerChoice = (names: string[]): Instruction[] => [{ verb: "Pick", pick: { ...TAKER, names } }, { verb: "AttachGuard", guard: "picked", to: "self" }];

/** The enemies in the staging area that take the next unclaimed Mount instead of a player (the flag `takesUnclaimedMount`). */
function takers(state: ScenarioState): string[] {
  return state.staging.filter((id) => state.cards[id]?.zone === "staging" && flagged(state, id, "takesUnclaimedMount"));
}

/**
 * The settle hook of Stolen Steeds' claim: notes who holds each Mount (and announces `mountLost` for a Mount whose holder lost it), then, with nothing resolving, gives the next loose Mount away: to the one Pommel-pouncer that takes it, or in a frame to the first
 * player (who chooses the hero, or the Pommel-pouncer when two take it). A game whose records hold no `claimsMounts` stops at the first check.
 */
export function mountSweep(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (!gameReads(state, ctx, '"claimsMounts"') || !flagged(state, "table", "claimsMounts")) return state;
  const noted = noteMountHolders(state, ctx);
  if (noted.stack.length > 0 || noted.lost || noted.failure || noted.stageCleared || noted.seats[noted.firstPlayer]?.eliminated) return noted;
  const mountId = mountObjectives(noted, ctx).find((id) => mountIsLoose(noted, id));
  if (mountId == null) return noted;
  const grabbers = takers(noted);
  if (grabbers.length === 1) return guardWith(noted, grabbers[0] ?? "", mountId);
  const claim = grabbers.length > 1 ? takerChoice([...new Set(grabbers.map((id) => printedOf(ctx.cards, noted.cards[id]?.code ?? "").name))]) : HERO_CLAIM;
  if (grabbers.length === 0 && pickCandidates(noted, HERO_WITH_ROOM, noted.firstPlayer, [], mountId, ctx).length === 0) return noted;
  return pushEffectFrame(noted, { frame: "ResolveEffect", sourceId: mountId, actor: noted.firstPlayer, peril: false, effectId: "300071:claim", instructions: claim, picked: [], cancel: null, blockCancel: null, cause: ruleCause("alep.faq-300071") }, steps);
}
