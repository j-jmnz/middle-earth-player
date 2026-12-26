// Rules: rr.framework-steps, rr.step-3-3, rr.step-3-4, rr.step-5-3, rr.engagement-check, rr.resources (data/rules/entries.json).
// The conditions the quest family adds (src/catalog/effect-schema-conditions.ts): where the round is in its framework steps,
// whether an enemy was engaged this encounter phase, and the current quest card's keywords.
import type { Condition } from "../../../catalog/boundary.ts";

import { cardArchery } from "../../combat/archery.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, reached } from "../../core/state.ts";
import { currentQuestId } from "../wilderland/night-quest.ts";
import { losesKeyword } from "../pelargir/stage-keyword.ts";

type Step = Extract<Condition, { kind: "step" }>["is"];

// The quest phase before the staging step is the commitment window (3.2); after it, the window of 3.3, until the quest resolves ("Play only
// after the staging step" is not after the resolution: rulings 2.87 and 3.244 on Elevenses, 12036). The quest is resolved once the resolution's first pass has run (questResolved) or the phase has stopped. In the encounter phase the
// engagement checks are made once the window after them (5.3) has been reached.
export function stepHolds(state: ScenarioState, step: Step): boolean {
  switch (step) {
    case "beforeStaging":
      return state.phase === "Quest" && state.mode === "questCommit";
    case "afterStaging":
      return state.phase === "Quest" && state.mode === "resolution" && !state.questResolved;
    case "beforeResolution":
      return state.phase === "Quest" && state.mode !== "stopped" && !(state.mode === "resolution" && state.questResolved);
    case "canTravel":
      return state.phase === "Travel" && state.activeLocation == null;
    case "afterEngagementChecks":
      return state.phase === "Encounter" && state.mode === "engagement" && reached(state, "5.3");
  }
}

// An enemy engaged a player during this encounter phase: noteEngaged (quest/engage.ts) leaves a mark on the table until the
// phase ends.
export function engagedThisPhase(state: ScenarioState): boolean {
  return flagged(state, "table", "engagedThisPhase");
}

// A keyword on the current quest card: printed (its keywords record, any flag set or number given) or Archery it gained.
export function questHasKeywords(state: ScenarioState, ctx: ReduceContext): boolean {
  const stage = state.questStage ? state.cards[state.questStage] : undefined;
  if (!stage) return false;
  // Archery the quest gained counts as a keyword too (Obsidian Arrows, 902008:A:1, then Savage Fray, 902009:A:2).
  return Object.values(printedOf(ctx.cards, stage.code).keywords).some((value) => value === true || typeof value === "number") || cardArchery(state, ctx.cards, stage).keyword > 0;
}

// The current quest card has this keyword, printed (Hall of Beorn's keywords) or gained from an effect (a flag on the card):
// Battle and Siege change what the committed characters count (hon.battle, hon.siege; quest.ts questStatOf).
export function currentQuestHas(state: ScenarioState, keyword: "battle" | "siege", cards: ReduceContext["cards"]): boolean {
  // A side quest that is the current quest counts instead of the main quest card (emce.side-quests-in-play).
  const id = currentQuestId(state);
  const stage = id ? state.cards[id] : undefined;
  if (!stage) return false;
  // The table flag gives the keyword to whichever card is the current quest, the main quest card or a side quest (Contested Battleground, 306200:A:2).
  // Shared engine: Unmapped Falls gives Siege the same way (310095:A:1).
  const tabled = flagged(state, "table", keyword === "battle" ? "currentQuestBattle" : "brandywineCurrentQuestSiege");
  return (printedOf(cards, stage.code).keywords[keyword] || flagged(state, stage.id, keyword) || tabled) && !losesKeyword(state, stage.id, keyword);
}

/**
 * "Each questing character not chosen does not count its Willpower" (03073:B:1): while the table holds ignoresWillpower, only a character holding countsWillpower adds its Willpower to the quest. "Heroes must spend 1 resource from their resource pool to count their
 * Willpower" (04016:A:1): a hero holding willpowerCostsResource counts it only once it holds countsWillpower, which its payment gives.
 */
export function willpowerIgnored(state: ScenarioState, id: string): boolean {
  return (flagged(state, "table", "ignoresWillpower") || flagged(state, id, "willpowerCostsResource")) && !flagged(state, id, "countsWillpower");
}
