// Rules: rr.traits, rr.printed (data/rules/entries.json), alep.faq-300085; ledger lines 300085:B:1, 300085:B:2.
// "Replace each printed instance of A or B in that card's ability text with 'A or B' until the end of the round": a card with the mark `allianceWiden` reads each Trait word of its own records that names one of its controller's two traits as "A or B", for the readers that take a Trait word:
// the pick filters (`trait`, `traits`, `notTraits`, `printedTrait`, at any depth: matchesPick), the hosts an attachment played from the hand names (attachmentHostIds), the `trait` of a condition (widenCondition, asked by the family's condition hook), the trait of a stat
// record's holders and of its `when` condition (widenedTrait, widenedWhen). `hasTrait` reads "A or B" as either trait, and a reader of printed Traits splits it (traitWords). The Traits the card prints are unchanged (alep.faq-300085: the contract changes the ability text, not the printed Traits).
import type { Condition, PickSpec } from "../../../catalog/boundary.ts";
import { heldLeast } from "../../core/state.ts";
import type { ScenarioState } from "../../core/state.ts";

/** The two traits the card's mark names, or null: the card holds no mark. */
export function widenedPair(state: ScenarioState, id: string | null | undefined): readonly [string, string] | null {
  if (id == null || state.modifiers.length === 0 || state.traitPairs == null) return null;
  const seat = heldLeast(state, id, "allianceWiden") - 1;
  return seat >= 0 ? (state.traitPairs[seat] ?? null) : null;
}

/** The Trait word as the mark reads it: one of the pair becomes "A or B". */
export function widenTrait(trait: string, pair: readonly [string, string]): string {
  return trait === pair[0] || trait === pair[1] ? `${pair[0]} or ${pair[1]}` : trait;
}

function widened(value: unknown, pair: readonly [string, string]): unknown {
  if (Array.isArray(value)) return value.map((item) => widened(item, pair));
  if (value == null || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (key === "trait" && typeof item === "string") out[key] = widenTrait(item, pair);
    else if ((key === "traits" || key === "notTraits") && Array.isArray(item)) out[key] = item.map((word) => (typeof word === "string" ? widenTrait(word, pair) : word));
    else if (key === "printedTrait" && typeof item === "string") out[key] = widenTrait(item, pair);
    else out[key] = widened(item, pair);
  }
  return out;
}

/** The filter the card with the mark reads: its Trait words that name the pair widened. A card with no mark reads the filter as it is. */
export function widenSpec(state: ScenarioState, spec: PickSpec, sourceId: string | null | undefined): PickSpec {
  const pair = widenedPair(state, sourceId);
  return pair ? (widened(spec, pair) as PickSpec) : spec;
}

/** The Trait word the card with the mark reads, widened when it names the pair: the trait of a stat record's holders. A card with no mark reads the word as it is. */
export function widenedTrait(state: ScenarioState, sourceId: string | null | undefined, trait: string): string;
export function widenedTrait(state: ScenarioState, sourceId: string | null | undefined, trait: string | undefined): string | undefined;
export function widenedTrait(state: ScenarioState, sourceId: string | null | undefined, trait: string | undefined): string | undefined {
  const pair = widenedPair(state, sourceId);
  return pair && trait != null ? widenTrait(trait, pair) : trait;
}

/** The words a Trait filter names: "A or B" is two. A reader of printed Traits tests each. */
export function traitWords(trait: string): readonly string[] {
  return trait.includes(" or ") ? trait.split(" or ") : [trait];
}

// The condition kinds whose `trait` the card with the mark reads widened. A new condition kind with a `trait` joins this list (src/catalog/effect-schema-conditions.ts).
const TRAIT_CONDITIONS: ReadonlySet<string> = new Set(["hasEngaged", "enemyInPlay", "heroesAll", "defendingAgainst", "locationThreat", "searchable"]);

/** The condition with its Trait word widened for the card with the mark: the same object when nothing changes (the caller then reads it as it is). */
export function widenCondition<T extends Condition>(state: ScenarioState, condition: T, sourceId: string | null | undefined): T {
  const trait = "trait" in condition && TRAIT_CONDITIONS.has(condition.kind) ? (condition as { trait?: string }).trait : undefined;
  if (trait == null) return condition;
  const word = widenedTrait(state, sourceId, trait);
  return word === trait ? condition : { ...condition, trait: word };
}
