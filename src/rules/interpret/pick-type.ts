// Rules: rr.objective-cards, rr.in-play-and-out-of-play (data/rules/entries.json).
//
// The card type a pick filter reads (matchesPick, pick.ts): the printed type, with what a card counts as where it lies.
import type { PickSpec } from "../../catalog/boundary.ts";
import { cardTypeOf, isAllyLike, type PrintedCard } from "../core/printed.ts";
import type { CardInstance, ScenarioState } from "../core/state.ts";
import { committedInStaging } from "../families/pelargir/committed.ts";
import { countsAsAttachment } from "./conditions.ts";
import type { ReduceContext } from "./interpret.ts";

/** Whether the card `id` is of the filter's type (`spec.type`, not "card" or "player"). `leftPlay`: the card left play as a character with the answered event, and is read as it was in play. */
export function typeMatches(state: ScenarioState, id: string, instance: CardInstance, printed: PrintedCard, spec: PickSpec, leftPlay: boolean, ctx: ReduceContext): boolean {
  // A card among a player's heroes is a hero: an ally that gained the hero card type sits there (heroType, families/play/sweep.ts).
  // An ally attached to another card (Wild Stallion) is an attachment while it is.
  const base = printed.type === "ally" && instance.host != null && instance.zone !== "heroes" ? "attachment" : cardTypeOf(instance, printed);
  // An objective ally with printed combat stats (Mendor, 01135) a player controls is an ally in play (isAllyLike), and still an objective card (rm.grima-objective-ally); so is one committed from the staging area
  // (Celador, families/pelargir/committed.ts), and one that just left play as a character, read for the event of its leaving (`leftPlay`).
  const objectiveAlly = base === "objective" && isAllyLike(printed);
  const type = objectiveAlly && ((instance.zone === "play" && instance.host == null) || leftPlay || committedInStaging(state, id)) ? "ally" : base;
  if (spec.type === "character") return type === "hero" || type === "ally";
  // An Objective-Location counts as a location as the active location, travelled to, explored or in the victory display, and stays an objective in the staging area (docs/scenarios/ered-mithrin/lost-in-mirkwood.md, Lost in Mirkwood): revealing one is no "revealed location".
  return type === spec.type || (spec.type === "location" && printed.alsoLocation === true) || (spec.type === "location" && printed.objectiveLocation && type === "objective" && instance.zone !== "staging") || (spec.type === "objective" && printed.type === "objective") || (spec.type === "attachment" && countsAsAttachment(state, id, ctx));
}
