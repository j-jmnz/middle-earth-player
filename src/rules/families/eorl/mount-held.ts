// Rules: alep.faq-300071, rr.ownership-and-control (data/rules/entries.json); ledger lines 300071:A:1, 300080:A:2.
// The Mount objectives of The Horse Lord's Ire (docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md, Mount objectives): who holds each one, and the loss of control `mountLost` announces. A Mount is held while it is claimed and attached to a hero; the
// seat that holds it is kept on the card (`mountHeldBy`, seat + 1) so the settle sweep can tell who lost control when the Mount lies in the staging area again (its host left play, or an effect attached it to an enemy as a guarded objective). A claim is no loss.
import type { ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount, inPlay } from "../../core/state.ts";
import { printedOf } from "../../core/printed.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { traitsOf } from "../misc/traits.ts";
import { queueHeard } from "../defense/listen.ts";
import { freeOfEncounters } from "../objectives/free.ts";

/** Whether the card is a Mount objective (an objective with the Mount trait, printed or gained). */
export function isMountObjective(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  const card = state.cards[id];
  return card != null && printedOf(ctx.cards, card.code).type === "objective" && traitsOf(state, id, ctx).includes("Mount");
}

/** The Mount objectives in play, in the order of the table. */
export function mountObjectives(state: ScenarioState, ctx: ReduceContext): string[] {
  return Object.values(state.cards).filter((card) => inPlay(card.zone) && isMountObjective(state, card.id, ctx)).map((card) => card.id);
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

/** Whether the Mount lies in the staging area with no encounter card guarding it, so a claim may take it. */
export function mountIsLoose(state: ScenarioState, id: string): boolean {
  const card = state.cards[id];
  return card != null && card.zone === "staging" && card.claimed !== true && freeOfEncounters(state, id);
}

/** The Restricted attachments a player may discard when one too many arrives: while Stolen Steeds is in play a Mount objective is never discarded (300071:A:1), so it is left out unless every choice is a Mount. */
export function notMounts(state: ScenarioState, ids: string[], ctx: ReduceContext): string[] {
  if (!flagged(state, "table", "claimsMounts")) return ids;
  const others = ids.filter((id) => !isMountObjective(state, id, ctx));
  return others.length > 0 ? others : ids;
}
