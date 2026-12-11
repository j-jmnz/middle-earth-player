// Rules: rr.attachment-cards, rr.restricted (data/rules/entries.json); ledger line 309038:A:1, alep.faq-309038.
// Saruman's "Artifact cards cannot be attached or unattached from him except by the effect below": an Artifact attached to a host that holds `artifactsBound` stays there. A move to another character, a return to the
// hand, a discard by a player card effect (the `cannotBeDiscardedByPlayer` flag the record sets on it) and the discard the Restricted keyword asks for are all unattaching, so none of them takes it off. The flag is held
// only while Saruman is in play, so a game without him never reads more than the flag.
import { printedOf } from "../../core/printed.ts";
import { flagged, type ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

/** Whether the card is an Artifact attached to a host that bars it from being unattached (Saruman, 309038:A:1). `sourceId`, when given, is the card whose effect asks: the host's own effect is the exception. */
export function artifactBound(state: ScenarioState, id: string, ctx: ReduceContext, sourceId?: string | null): boolean {
  const card = state.cards[id];
  if (!card?.host || state.modifiers.length === 0) return false;
  if (sourceId !== undefined && sourceId === card.host) return false;
  return flagged(state, card.host, "artifactsBound") && printedOf(ctx.cards, card.code).traits.includes("Artifact");
}
