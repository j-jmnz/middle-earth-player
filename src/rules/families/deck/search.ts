// Rules: rr.search (data/rules/entries.json).
//
// A search of a player's deck resolves with a step of its own, found or not: the seat, the source card, how far it looked,
// the cards it saw and the cards it took. It is what the last move's line and the Log tell (the table's words for it), and
// what keeps Undo from taking back a look at the deck (engine/undo.ts). A Pick or an Each from the deck is a search unless
// its record says `noSearch`, a printed line that looks at or reveals cards without searching them.
import type { PickSpec } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { traitsOf } from "../misc/traits.ts";
import { deckPool } from "../uncharted/pick.ts";

// The fields of a filter that the words of an empty search can name (a Trait, a card type). With any other field the cards
// named could be in the deck and not fit, so the words say less.
const NAMED_FIELDS: ReadonlySet<string> = new Set(["type", "control", "from", "top", "cardType", "trait", "traits"]);

function wantedOf(spec: PickSpec): { traits: readonly string[]; type?: string } | null {
  if (Object.keys(spec).some((key) => !NAMED_FIELDS.has(key))) return null;
  const traits = spec.trait ? [spec.trait] : (spec.traits ?? []);
  const type = spec.cardType ?? (spec.type === "card" ? undefined : spec.type);
  return { traits, ...(type ? { type } : {}) };
}

// "The top X cards": the printed number, or the Traits the source's host has now (306188:A:2); absent for the whole deck.
function topOf(state: ScenarioState, spec: PickSpec, sourceId: string | null, ctx: ReduceContext): number | undefined {
  if (spec.topTraits !== true) return spec.top;
  const host = sourceId ? state.cards[sourceId]?.host : null;
  return host == null ? 0 : traitsOf(state, host, ctx).length;
}

export type Searched = {
  spec: PickSpec;
  seat: number;
  sourceId: string | null;
  taken: readonly string[];
  // Whether any card of those seen fits, taken or not.
  matched: boolean;
  // A limit the filter does not hold (a total cost): the empty search cannot name what it looked for.
  limited?: boolean;
  // `taken` holds the cards found, each of them chosen or left after the search (an Each with no `upTo`).
  offered?: boolean;
};

/** Pushes the search step, when the pick is a search of a deck that had a card to see. Called before the cards move. */
export function noteSearch(state: ScenarioState, { spec, seat, sourceId, taken, matched, limited, offered }: Searched, ctx: ReduceContext, steps: EngineStep[]): void {
  if (spec.from !== "deck" || spec.looked === true || spec.noSearch === true) return;
  const top = topOf(state, spec, sourceId, ctx);
  const seen = deckPool(state, seat, spec).slice(0, top ?? Number.MAX_SAFE_INTEGER);
  if (seen.length === 0) return;
  const wanted = matched || limited ? null : wantedOf(spec);
  steps.push({ kind: "search", seat, sourceId, ...(top != null ? { top } : {}), seen: [...seen], taken: [...taken], matched, ...(wanted ? { wanted } : {}), ...(offered ? { offered: true as const } : {}), cause: currentCause(steps, UNATTRIBUTED) });
}
