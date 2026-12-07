// Rules: alep.faq-300071, rr.ownership-and-control (data/rules/entries.json); ledger lines 300071:A:1, 300080:A:2.
// The Mount objectives of The Horse Lord's Ire (docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md, Mount objectives): who holds each one, and the loss of control `mountLost` announces. A Mount is held while it is claimed and attached to a hero; the
// seat that holds it is kept on the card (`mountHeldBy`, seat + 1) so the settle sweep can tell who lost control when the Mount lies in the staging area again (its host left play, or an effect attached it to an enemy as a guarded objective). A claim is no loss.
import type { ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount, inPlay, updateCard } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { printedOf } from "../../core/printed.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { traitsOf } from "../misc/traits.ts";
import { memoOf, type StateMemo } from "../../interpret/constant-records.ts";
import { queueHeard } from "../defense/listen.ts";

/** Whether the card is a Mount objective (an objective with the Mount trait, printed or gained). */
export function isMountObjective(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  const card = state.cards[id];
  return card != null && printedOf(ctx.cards, card.code).type === "objective" && traitsOf(state, id, ctx).includes("Mount");
}

const OBJECTIVES: StateMemo<readonly string[]> = new WeakMap();

/** The Mount objectives in play, in the order of the table (read once for a state: a settle pass asks several times). */
export function mountObjectives(state: ScenarioState, ctx: ReduceContext): readonly string[] {
  return memoOf(OBJECTIVES, state, ctx, () => Object.values(state.cards).filter((card) => inPlay(card.zone) && isMountObjective(state, card.id, ctx)).map((card) => card.id));
}

/** The seat that controls the Mount (claimed, attached to a hero), or null: a Mount in the staging area, guarded or loose, is controlled by nobody. */
export function mountHolder(state: ScenarioState, id: string): number | null {
  const card = state.cards[id];
  return card != null && card.claimed === true && card.host != null && card.controller != null ? card.controller : null;
}

const HELD = "mountHeldBy";

/**
 * The settle step that keeps `mountHeldBy` true to the table: a Mount a seat holds is marked with that seat; a marked Mount nobody holds now announces `mountLost` for the marked seat (heard only by a card that waits for it) and loses its mark.
 * Every Mount in play is read, so a game that deals none changes nothing.
 */
export function noteMountHolders(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  let next = state;
  for (const id of mountObjectives(state, ctx)) {
    const held = mountHolder(next, id);
    const marked = heldAmount(next, id, HELD) - 1;
    if ((held ?? -1) === marked) continue;
    const others = next.modifiers.filter((modifier) => !(modifier.instanceId === id && modifier.stat === HELD));
    next = { ...next, modifiers: held == null ? others : [...others, { instanceId: id, sourceId: id, stat: HELD, amount: held + 1, until: "whileSourceInPlay" }] };
    if (held == null && marked >= 0) next = queueHeard(next, ctx, { trigger: "mountLost", seat: marked, cardId: id, subject: id });
  }
  return next;
}

/** The encounter card in play that guards the Mount (it is attached to it and still hosted by it), or undefined: the one definition of a guarded Mount. */
export function guardOfMount(state: ScenarioState, id: string): string | undefined {
  return state.cards[id]?.attachments.find((other) => state.cards[other]?.host === id && inPlay(state.cards[other]?.zone ?? "removed"));
}

/** Whether the Mount lies in the staging area with no encounter card guarding it, so a claim may take it. */
export function mountIsLoose(state: ScenarioState, id: string): boolean {
  const card = state.cards[id];
  return card != null && card.zone === "staging" && card.claimed !== true && guardOfMount(state, id) == null;
}

/** The Restricted attachments a player may discard when one too many arrives: while Stolen Steeds is in play a Mount objective is never discarded (300071:A:1), so it is left out unless every choice is a Mount. */
export function notMounts(state: ScenarioState, ids: string[], ctx: ReduceContext): string[] {
  if (!flagged(state, "table", "claimsMounts")) return ids;
  const others = ids.filter((id) => !isMountObjective(state, id, ctx));
  return others.length > 0 ? others : ids;
}

/**
 * A Mount objective whose controller is eliminated: "Mount objectives cannot be discarded or leave play" (300071:A:1) wins over the rule that discards what the seat controls (rr.player-elimination), so the Mount detaches into the staging area, faceup and unclaimed,
 * and the settle sweep claims it again. Null for any other card and while Stolen Steeds is not in play (an official card is never read here).
 */
export function mountDetached(state: ScenarioState, id: string, ctx: ReduceContext): ScenarioState | null {
  if (!flagged(state, "table", "claimsMounts") || !isMountObjective(state, id, ctx)) return null;
  return updateCard(moveCard(state, id, { zone: "staging" }), id, { face: "up", controller: null });
}
