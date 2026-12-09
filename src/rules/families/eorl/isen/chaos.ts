// Rules: rr.forced, rr.engaged, rr.limits (data/rules/entries.json); ledger line 306206:A:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Readings; alep.faq-306194).
// Chaos and Confusion: after an engagement makes a Dunland enemy's Forced effect trigger, one of its engagement Forced effects resolves a second time; the limit is once for each enemy in each phase, so the repeat is one effect, the one the first player has resolve first.
import type { Found } from "../../../windows/triggers.ts";
import type { GameEvent, ScenarioState } from "../../../core/state.ts";
import { flagged } from "../../../core/state.ts";
import { printedOf } from "../../../core/printed.ts";
import { hasTrait } from "../../../interpret/conditions.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";

/** Whether the effect is one an encounter side quest gives every enemy it names (A History of Strife: "each Dunland enemy gains ... Forced"): it is that enemy's Forced effect for the repeat. */
const grantsForced = (one: Found, ctx: ReduceContext): boolean => typeof one.effect.subject === "object" && printedOf(ctx.cards, one.instance.code).type === "encounter-side-quest";

/** The Forced effects an engagement triggers, and the ones of them that may repeat: while the table holds `repeatsEngagedForced`, the Dunland enemy's "after it engages you" effects (its own and a granted one). The enemy is marked `chaosRepeated` for the phase at once. The state is the one with the mark. */
export function repeatEngagedForced(state: ScenarioState, found: readonly Found[], event: GameEvent, ctx: ReduceContext): { readonly state: ScenarioState; readonly found: readonly Found[]; readonly repeat: readonly Found[] } {
  if (event.trigger !== "engaged" || event.subject == null || state.modifiers.length === 0 || !flagged(state, "table", "repeatsEngagedForced")) return { state, found, repeat: [] };
  const enemy = event.subject;
  const own = found.filter((one) => one.effect.trigger === "engaged" && (one.instance.id === enemy || grantsForced(one, ctx)));
  if (own.length === 0 || flagged(state, enemy, "chaosRepeated") || !hasTrait(state, enemy, "Dunland", ctx)) return { state, found, repeat: [] };
  const marked: ScenarioState = { ...state, modifiers: [...state.modifiers, { instanceId: enemy, sourceId: "table", stat: "chaosRepeated", amount: 1, until: "endOfPhase" }] };
  return { state: marked, found, repeat: own };
}

/** `found` with the first effect that is also among `repeat` found twice in a row: the one repeat the limit allows. */
export function repeatFirst(found: readonly Found[], repeat: readonly { readonly effectId: string; readonly sourceId: string }[]): readonly Found[] {
  const at = found.findIndex((one) => repeat.some((entry) => entry.effectId === one.effect.id && entry.sourceId === one.instance.id));
  return at < 0 ? found : [...found.slice(0, at + 1), found[at] as Found, ...found.slice(at + 1)];
}
