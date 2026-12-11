// Rules: rr.exhausted, rr.the-word-choose (data/rules/entries.json); ledger lines 308010:A:2, 308011:B:1, 308011:B:2.
// The pick filters of the Fell Summer cards: `hostWith`, an attachment whose host has a trait and is ready or exhausted (the Staff on an Istari character, 308011:B:1); `notOnCharacter`, an attachment not on a character (310075:A:1); `doomedWord`, a card with the word "doomed" in its printed text box that is not blanked (309037:A:1); `highestPrintedX`, an enemy whose highest printed attribute (Threat, Attack,
// Defense or hit points) is the X the player chose to pay, once X is known (Word of Persuasion, 308010:A:2).
import type { PickSpec } from "../../../catalog/boundary.ts";
import { textBlank } from "../attachments/hold.ts";
import { isCharacterType, printedOf } from "../../core/printed.ts";
import { flagged, type ScenarioState } from "../../core/state.ts";
import { hasTrait } from "../../interpret/conditions.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { PickContext } from "../../interpret/pick.ts";

/** The highest of an enemy's printed Threat, Attack, Defense and hit points. */
function highestPrinted(state: ScenarioState, id: string, ctx: ReduceContext): number {
  const card = state.cards[id];
  if (!card) return 0;
  const printed = printedOf(ctx.cards, card.code);
  return Math.max(printed.threat ?? 0, printed.attack ?? 0, printed.defense ?? 0, printed.health ?? 0);
}

/** False for a card the filter takes out; true for any other pick. */
export function fellSummerPickMatches(state: ScenarioState, id: string, spec: PickSpec, at: PickContext, ctx: ReduceContext): boolean {
  if (spec.hostWith) {
    const host = state.cards[state.cards[id]?.host ?? ""];
    if (!host) return false;
    if (spec.hostWith.trait && !hasTrait(state, host.id, spec.hostWith.trait, ctx)) return false;
    if (spec.hostWith.state && host.exhausted !== (spec.hostWith.state === "exhausted")) return false;
  }
  // "A printed enemy": a card that prints the enemy type, not a hero or an ally that gained it (a Fallen hero `~enemy`, a Reanimated Dead `~dead`, a turncoat card; alep.faq-308010).
  if (spec.highestPrintedX && (state.cards[id]?.code.includes("~") || (at.x != null && highestPrinted(state, id, ctx) !== at.x))) return false;
  if (spec.doomedWord && (!printedOf(ctx.cards, state.cards[id]?.code ?? "").doomedWord || textBlank(state, id, ctx.cards))) return false;
  if (spec.notOnCharacter) {
    const host = state.cards[state.cards[id]?.host ?? ""];
    if (host && isCharacterType(printedOf(ctx.cards, host.code))) return false;
  }
  if (spec.fearAttached && !flagged(state, id, "fearAttached")) return false;
  if (spec.betweenWalls && !flagged(state, id, "betweenWalls")) return false;
  return true;
}
